#!/bin/bash
# Builds IRON for the simulator and uses it on a simulated iPhone, the same way on GitHub and on Codemagic.
# Usage: run-sim.sh build | use   (needs "npm install" at the root and "npm ci && npm run sync" in mobile first)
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
export TEST_RUNNER_IRON_API=http://localhost:8790 TEST_RUNNER_IRON_TEST_SCRIPT="$ROOT/mobile/test/sim.js"
SIM=$(xcrun simctl list devices available -j | node -e 'const d=JSON.parse(require("fs").readFileSync(0)).devices;const l=Object.keys(d).filter(k=>/iOS/.test(k)).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).flatMap(k=>d[k]).filter(x=>/^iPhone \d+$/.test(x.name));console.log(l.at(-1).udid)')
xcrun simctl boot "$SIM" || true; xcrun simctl bootstatus "$SIM" -b
# A slow Mac sometimes can't start Apple's test tool. Only then, start over with a fresh app and server.
# An app that stops answering is never tried again, and any check that failed before the Mac gave up is still shown.
for try in 1 2 3; do
  node "$ROOT/tests/dev-server.mjs" 8790 > /tmp/server.log 2>&1 & SERVER=$!
  rm -rf /tmp/pictures; node "$ROOT/mobile/test/pictures.mjs" "$SIM" /tmp/pictures > /tmp/pictures.log 2>&1 & PICTURES=$!
  rm -rf /tmp/iphone.xcresult; xcrun simctl uninstall "$SIM" com.trainiron.app || true
  xcodebuild test-without-building -project App.xcodeproj -scheme App -destination "id=$SIM" -derivedDataPath build \
    -resultBundlePath /tmp/iphone.xcresult 2>&1 | tee /tmp/ui.log | grep -E "error:|Test Case|passed|failed" || true
  grep -qE "failed to initialize for UI testing|Timed out while evaluating|Timed out attempting to launch app" /tmp/ui.log || break
  [ "$try" = 3 ] && break
  echo "The Mac's test tool gave up (try $try)"; grep -v '^ok' /tmp/server.log || true; kill "$SERVER" "$PICTURES" || true; sleep 2
done
cat /tmp/server.log
curl -s http://localhost:8790/__test/report > /tmp/report.json
# what the phone's own Photos holds now; a new simulator has no PNG in it
SAVED=$(find "$HOME/Library/Developer/CoreSimulator/Devices/$SIM/data/Media/DCIM" -iname '*.png' | wc -l | tr -d ' '); echo "$SAVED pictures from IRON in Photos"
kill "$PICTURES" "$SERVER" || true; cat /tmp/pictures.log
# small copies of the pictures go in the log too
if [ -n "$GITHUB_ACTIONS" ]; then for f in /tmp/pictures/*.png; do
  n=$(basename "$f" .png)
  sips -s format jpeg -s formatOptions 55 -Z 1100 "$f" --out /tmp/p.jpg > /dev/null 2>&1 && base64 -i /tmp/p.jpg | fold -w 4000 | sed "s/^/PIC $n /"
done || true; fi
node -e 'const r=JSON.parse(require("fs").readFileSync("/tmp/report.json"));const bad=r.filter(x=>!x.ok);console.log(r.length+" checks, "+bad.length+" failed");if(bad.length||r.length<47){console.log(JSON.stringify(bad,null,1));process.exit(1)}' || exit 1
[ "$SAVED" -ge 2 ] || { echo "Photos doesn't hold both pictures"; exit 1; }
grep -q "TEST EXECUTE SUCCEEDED" /tmp/ui.log || { grep -m1 -A60 "stopped answering" /tmp/ui.log; tail -40 /tmp/ui.log; exit 1; }
