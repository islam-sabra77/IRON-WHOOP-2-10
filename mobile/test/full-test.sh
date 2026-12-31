#!/bin/bash
# The steps of Codemagic's "Full tests" (codemagic.yaml). Usage: full-test.sh tools | unit | web | repeat | build | phone | widgets | area KIND WHAT | results
set -o pipefail
cd "$(dirname "$0")/../.." || exit 1
run() { local name=$1; shift; "$@" 2>&1 | tee "/tmp/$name.log" && touch "/tmp/ok-$name"; }
case $1 in
  tools) npm install && (cd tests && npm install && npx playwright install chromium webkit) && (cd mobile && npm ci && npm run sync) ;;
  unit) cd tests && run unit bash -c 'npm run lint && npm run unit' ;;
  web) cd tests && PLAYWRIGHT_JSON_OUTPUT_NAME=/tmp/web.json IRON_WEBKIT=1 run web npx playwright test --reporter=list,json ;;
  repeat) cd tests && run repeat npx playwright test accounts --project=chromium --repeat-each=10 --reporter=dot ;;
  build) mobile/test/run-sim.sh build ;;
  phone) run phone mobile/test/run-sim.sh use ;;
  widgets) run widgets mobile/test/run-sim.sh widgets ;;
  area) node mobile/test/area.mjs "$2" "$3" ;;
  results)
    bad=0
    for t in unit web repeat phone widgets; do if [ -f "/tmp/ok-$t" ]; then echo "PASSED  $t"; else echo "FAILED  $t"; bad=1; fi; done
    cat /tmp/unit.log /tmp/web.log /tmp/repeat.log /tmp/phone.log /tmp/widgets.log 2>/dev/null | grep -E '^(#|ℹ) (pass|fail) |^ +[0-9]+ (passed|failed|flaky)|[0-9]+ checks, '
    [ $bad = 0 ] && exit 0
    cat /tmp/unit.log /tmp/web.log /tmp/repeat.log /tmp/phone.log /tmp/widgets.log 2>/dev/null | grep -E '^not ok|✖|problem|^ +\[[a-z-]+\] › |^FAIL' | sort -u | head -60
    exit 1 ;;
esac
