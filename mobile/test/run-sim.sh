#!/bin/bash
# Builds IRON for the simulator and uses it on a simulated iPhone, the same way on GitHub and on Codemagic.
# Usage: run-sim.sh build | use | widgets [PART] | health no|yes   (needs "npm install" at the root and "npm ci && npm run sync" in mobile first)
set -o pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd); cd "$ROOT/mobile/ios/App" || exit 1
if [ "$1" = build ]; then
  # only this test copy may use the test server on the same machine
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" App/Info.plist
  xcodebuild -version; xcrun simctl list devices available | grep iPhone | head -5
  xcodebuild build-for-testing -project App.xcodeproj -scheme App -configuration Debug -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath build CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM=Y62MHT9S8H ARCHS="$(uname -m)" 2>&1 | tee /tmp/build.log | grep -E "error:|warning: .*Iron|BUILD|TEST BUILD" || true
  grep -q "TEST BUILD SUCCEEDED" /tmp/build.log || { tail -60 /tmp/build.log; exit 1; }
  exit 0
fi
# "use" is IRON itself; "widgets" is the live timer and the widgets, outside IRON; "health" is Apple Health, refused or allowed
SCRIPT=sim.js; ONLY="-only-testing:IronUITests/IronUITests"; LEAST=47
if [ "$1" = widgets ]; then SCRIPT=widgets.js; ONLY=-only-testing:IronUITests/IronWidgetTests; LEAST=3; fi
if [ "$1" = health ]; then SCRIPT=health.js; ONLY=-only-testing:IronUITests/IronHealthTest; LEAST=5; [ "$2" = no ] || LEAST=19; fi
export TEST_RUNNER_IRON_API=http://localhost:8790 TEST_RUNNER_IRON_TEST_SCRIPT="$ROOT/mobile/test/$SCRIPT" LEAST
# "widgets timer", "widgets more" or "widgets widgets" is one part of it, so that several Macs can share the work
if [ -n "$2" ]; then { echo "window.IRON_PART='$2';"; cat "$ROOT/mobile/test/$SCRIPT"; } > /tmp/part.js; export TEST_RUNNER_IRON_TEST_SCRIPT=/tmp/part.js; fi
SIM=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const l=Object.keys(d).filter(k=>/iOS/.test(k)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).flatMap(k=>d[k]).filter(x=>/^iPhone \d+$/.test(x.name));console.log(l.at(-1).udid)')
# iOS asks about Health once per phone, so each health run gets a new simulated iPhone, thrown away at the end. The refusal is in Arabic
if [ "$1" = health ]; then
  read -r KIND SYSTEM < <(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;for(const k in d)for(const x of d[k])if(x.udid===process.argv[1])console.log(x.deviceTypeIdentifier,k)' "$SIM")
  SIM=$(xcrun simctl create "IRON health" "$KIND" "$SYSTEM"); trap 'xcrun simctl delete "$SIM" || true' EXIT
  xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null
  if [ "$2" = no ]; then
    xcrun simctl spawn "$SIM" defaults write "Apple Global Domain" AppleLanguages -array ar; xcrun simctl spawn "$SIM" defaults write "Apple Global Domain" AppleLocale ar_SA
    xcrun simctl shutdown "$SIM"
  fi
fi
xcrun simctl boot "$SIM" || true; xcrun simctl bootstatus "$SIM" -b
# A phone that just started is busy with itself. On a slow Mac iOS then gives up drawing widgets and live timers in time
# ("Watchdog provision violated"), keeps the old view under a spinner and tries again only at the next change, or after ten minutes.
[ "$1" = widgets ] && sleep 100
# A slow Mac sometimes can't start Apple's test tool. Only then, start over with a fresh app and server.
# An app that stops answering is never tried again, and any check that failed before the Mac gave up is still shown.
# how much memory drawing the widgets and the live timer takes (on an iPhone the limit is 30 MB)
( old=; while sleep 2; do now=$(ps -axo pid=,rss=,comm= | awk '/IronWidgets$/ {printf "%s %dMB  ", $1, $2/1024}'); [ "$now" != "$old" ] && echo "$(date +%T) $now"; old=$now; done > /tmp/memory.log 2>&1 ) & MEMORY=$!
for try in 1 2 3; do
  touch /tmp/pictures.log.start; node "$ROOT/tests/dev-server.mjs" 8790 > /tmp/server.log 2>&1 & SERVER=$!
  rm -rf /tmp/pictures; node "$ROOT/mobile/test/pictures.mjs" "$SIM" /tmp/pictures > /tmp/pictures.log 2>&1 & PICTURES=$!
  rm -rf /tmp/iphone.xcresult; xcrun simctl uninstall "$SIM" com.trainiron.app || true
  xcodebuild test-without-building -project App.xcodeproj -scheme App -destination "id=$SIM" -derivedDataPath build "$ONLY" \
    -resultBundlePath /tmp/iphone.xcresult 2>&1 | tee /tmp/ui.log | grep -E "error:|Test Case|passed|failed" || true
  # Apple's own part that draws every live timer and widget can be stopped for being too slow; then nothing shows until it is back
  SICK=$(find ~/Library/Logs/DiagnosticReports -name 'WidgetRenderer*.ips' -newer /tmp/pictures.log.start 2>/dev/null | head -1)
  { grep -qE "failed to initialize for UI testing|Timed out while evaluating|Timed out while requesting screenshot|Timed out attempting to launch app" /tmp/ui.log; } || { [ -n "$SICK" ] && ! grep -q "TEST EXECUTE SUCCEEDED" /tmp/ui.log; } || break
  [ "$try" = 3 ] && break
  echo "The Mac's test tool gave up (try $try)"; grep -v '^ok' /tmp/server.log || true; kill "$SERVER" "$PICTURES" || true; sleep 2
  if [ "$1" = widgets ]; then xcrun simctl shutdown "$SIM"; xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null; sleep 100; fi
done
if [ "$SCRIPT" = widgets.js ] && [ "${2:-timer}" = timer ]; then # what stays of a live timer when the phone restarts
  xcrun simctl io "$SIM" screenshot /tmp/pictures/98-before-restart.png; xcrun simctl shutdown "$SIM"; xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null; sleep 25
  xcrun simctl io "$SIM" screenshot /tmp/pictures/99-after-restart.png
fi || true
cat /tmp/server.log
# anything on the simulated iPhone that crashed: its name, why and where
find ~/Library/Logs/DiagnosticReports -name '*.ips' -newer /tmp/build.log 2>/dev/null | head -8 | while read -r f; do
  node -e 'const t=require("fs").readFileSync(process.argv[1],"utf8"),i=t.indexOf("\n");const h=JSON.parse(t.slice(0,i)),d=JSON.parse(t.slice(i));const im=d.usedImages||[];console.log("crash "+h.app_name+" "+h.timestamp+" "+JSON.stringify(d.exception)+" "+JSON.stringify(d.termination||{})+" "+JSON.stringify(d.asi||{}).slice(0,900));const th=(d.threads||[]).find(x=>x.triggered);console.log(((d.lastExceptionBacktrace||(th&&th.frames)||[]).slice(0,14)).map(x=>"  "+((im[x.imageIndex]||{}).name)+" "+(x.symbol||x.imageOffset)).join("\n"))' "$f" 2>&1 | cut -c1-1500
done || true
kill "$MEMORY" || true; echo "memory of the widgets' process:"; tail -60 /tmp/memory.log
echo "what iOS says about drawing them:"
xcrun simctl spawn "$SIM" log show --last 40m --style compact --predicate '(process == "chronod" OR process == "liveactivitiesd") AND (eventMessage CONTAINS[c] "fail" OR eventMessage CONTAINS[c] "error" OR eventMessage CONTAINS[c] "budget" OR eventMessage CONTAINS[c] "timed out") AND eventMessage CONTAINS "trainiron"' 2>/dev/null | tail -60 | cut -c1-500 || true
xcrun simctl spawn "$SIM" log show --last 40m --style compact --predicate 'process == "IronWidgets" AND (messageType == error OR messageType == fault)' 2>/dev/null | tail -40 | cut -c1-400 || true
echo "IRON's own steps after a button:"
xcrun simctl spawn "$SIM" log show --info --last 40m --style compact --predicate 'subsystem == "com.trainiron.app"' 2>/dev/null | tail -40 | cut -c1-160 || true
xcrun simctl spawn "$SIM" log show --last 20m --style compact --predicate 'process == "SpringBoard" AND eventMessage CONTAINS "unrecognized selector"' 2>/dev/null | tail -3 | cut -c1-600 || true
curl -s http://localhost:8790/__test/report > /tmp/report.json
# what the phone's own Photos holds now; a new simulator has no PNG in it
SAVED=$(find "$HOME/Library/Developer/CoreSimulator/Devices/$SIM/data/Media/DCIM" -iname '*.png' | wc -l | tr -d ' '); echo "$SAVED pictures from IRON in Photos"
kill "$PICTURES" "$SERVER" || true; cat /tmp/pictures.log
# small copies of the pictures go in the log too
if [ -n "$GITHUB_ACTIONS" ]; then for f in /tmp/pictures/*.png; do
  n=$(basename "$f" .png)
  [ -z "$2" ] || n="$1-$2-$n"
  sips -s format jpeg -s formatOptions 70 -Z 1500 "$f" --out /tmp/p.jpg > /dev/null 2>&1 && base64 -i /tmp/p.jpg | fold -w 4000 | sed "s/^/PIC $n /"
done || true; fi
[ "$1" = health ] && cp -R /tmp/pictures "/tmp/pictures-health-$2"
node -e 'const r=JSON.parse(require("fs").readFileSync("/tmp/report.json"));const bad=r.filter(x=>!x.ok);console.log(r.length+" checks, "+bad.length+" failed");if(bad.length||r.length<+process.env.LEAST){console.log(JSON.stringify(bad,null,1));process.exit(1)}' || exit 1
[ "$SCRIPT" != sim.js ] || [ "$SAVED" -ge 2 ] || { echo "Photos doesn't hold both pictures"; exit 1; }
grep -q "TEST EXECUTE SUCCEEDED" /tmp/ui.log || { grep -m1 -A60 "stopped answering" /tmp/ui.log; tail -40 /tmp/ui.log; exit 1; }
