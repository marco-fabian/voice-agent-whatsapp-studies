#!/usr/bin/env bash
# Regenerates every diagram (LLD v1, 5 flow maps, banner, HLD) and renders them to PNG at 2x.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -z "${CHROME:-}" ]; then
  if [ -x "/c/Program Files/Google/Chrome/Application/chrome.exe" ]; then CHROME="/c/Program Files/Google/Chrome/Application/chrome.exe"
  else CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; fi
fi
PY_CMD="$(command -v python3 || command -v python)"
to_win_path() {
  if command -v cygpath >/dev/null 2>&1; then cygpath -m "$1"; else echo "$1"; fi
}
shot() {
  local src="$(to_win_path "$PWD/$1")"
  local dst="$(to_win_path "$PWD/$4")"
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 --virtual-time-budget=4000 --window-size="$2,$3" --screenshot="$dst" "file:///$src" 2>/dev/null
}
size() { "$PY_CMD" -c "import re,sys;m=re.search(r'viewBox=\"0 0 (\d+) (\d+)',open(sys.argv[1],encoding='utf-8').read());print(m[1],m[2])" "$1"; }
"$PY_CMD" architecture/draw_flows.py >/dev/null
for f in architecture/v*.svg architecture/flows/*.svg; do read w h < <(size "$f"); shot "$f" "$w" "$h" "${f%.svg}.png"; done
if [ -f assets/build.py ]; then
  bh=$("$PY_CMD" assets/build.py)
  shot assets/banner.html 1280 "$bh" assets/banner.png
  shot assets/hld.html 1200 500 assets/hld-light.png
fi
echo "rendered; now open every PNG and check it"
