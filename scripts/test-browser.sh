#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
engine=${FIREFOX_BIN:-firefox}
node "$repo/scripts/browser-curia.cjs" "$scratch/html"
mkdir "$scratch/profile"
if [[ -n ${FIREFOX_TEST_PROFILE:-} ]]; then cp -a "$FIREFOX_TEST_PROFILE/." "$scratch/profile/"; fi
cat >> "$scratch/profile/user.js" <<'PREF'
user_pref("browser.dom.window.dump.enabled", true);
user_pref("media.autoplay.default", 0);
user_pref("media.cubeb.backend", "null");
PREF
"$engine" --headless --no-remote --profile "$scratch/profile" "file://$scratch/html/index.html" >"$scratch/result" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; rm -rf -- "$scratch"' EXIT
for ((i=0; i<150; i++)); do
  if grep '^CURIA_PASS' "$scratch/result"; then exit 0; fi
  if grep '^CURIA_FAIL' "$scratch/result"; then exit 1; fi
  kill -0 "$pid" 2>/dev/null || exit 1
  sleep .2
done
echo "Firefox não concluiu o cenário em 30 segundos." >&2
exit 1
