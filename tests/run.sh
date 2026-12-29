#!/usr/bin/env bash
# Browser tests for Elevenses: the built site, served locally against a mock of the database (mock/server.js, the
# same access rules as supabase.sql), with the clock fixed at Sunday 20 December 2026, 12:30 UK.
#   tests/run.sh             the whole suite (about 25 minutes)
#   tests/run.sh t80 t94     just these
# Needs: node, Playwright with Chromium, python3, faketime. Screenshots go to tests/.out (not committed).
set -u
cd "$(dirname "$0")"; T=$(pwd); R=$(cd .. && pwd); WEB="$T/.web"; OUT="$T/.out"; FT='@2026-12-20 12:30:00'
ALL="t49 t52 t53 t56 t60 t63 t64 t68 t70 t71 t72 t73 t74 t75 t76 t77 t78 t80 t82 t83 t84 t85 t86 t87 t88 t89 t90 t91 t92 t93 t94 t95 t97 t98 t99 t100 t101 t103 t104 t105 t106 t107 t108 t109 t110 t111 t112 t113 t114"
LIST="${*:-$ALL}"
command -v faketime >/dev/null || { echo "faketime is missing (apt-get install -y faketime)"; exit 2; }
node "$R/build.js" >/dev/null || { echo "build failed"; exit 2; }
mkdir -p "$WEB" "$OUT"
stop() { pkill -f "node $T/mock/server.js" 2>/dev/null; pkill -f "http.server 8812 --directory $WEB" 2>/dev/null; pkill -f "$T/badserver.py" 2>/dev/null; true; }
serve() {   # a fresh mock and a fresh copy of the build, pointed at the mock
  pkill -f "node $T/mock/server.js" 2>/dev/null; sleep 0.3
  (setsid faketime -f "$FT" node "$T/mock/server.js" >/dev/null 2>&1 &); sleep 1
  rm -rf "$WEB/fivefold"; mkdir -p "$WEB/fivefold"; cp -r "$R/index.html" "$R/games" "$R/fonts" "$R/sw.js" "$R/manifest.webmanifest" "$R"/*.png "$WEB/fivefold/"
  grep -rl "jrrmmempewnjsjhdmvjl.supabase.co" "$WEB/fivefold" | xargs sed -i 's|https://jrrmmempewnjsjhdmvjl.supabase.co|http://localhost:8811|'
  pgrep -f "http.server 8812 --directory $WEB" >/dev/null || (setsid python3 -m http.server 8812 --directory "$WEB" >/dev/null 2>&1 &); sleep 0.5
}
trap stop EXIT
pass=0; fail=0; bad=""
for t in $LIST; do
  serve
  [ "$t" = t91 ] && { pkill -f "$T/badserver.py" 2>/dev/null; (setsid python3 "$T/badserver.py" "$WEB" >/dev/null 2>&1 &); sleep 0.5; }
  r=$(cd "$OUT" && timeout 400 faketime -f "$FT" node -r "$T/compat.js" "$T/$t.js" 2>&1)
  p=$(grep -c '^PASS' <<<"$r"); f=$(grep -c '^FAIL' <<<"$r"); s=$(grep -c 'STOPPED\|TimeoutError' <<<"$r")
  pass=$((pass + p)); fail=$((fail + f))
  if [ "$f" -gt 0 ] || [ "$s" -gt 0 ] || [ "$p" -eq 0 ]; then bad="$bad $t"; echo "$t  $p passed, $f failed${s:+ }$( [ "$s" -gt 0 ] && echo '(stopped)')"; grep -E '^FAIL|STOPPED|waiting for locator' <<<"$r" | head -4 | cut -c1-200
  else echo "$t  $p passed"; fi
done
echo "---"; echo "$pass checks passed, $fail failed${bad:+; failing:$bad}"
[ -z "$bad" ]
