#!/usr/bin/env sh
# Hope World launcher: macOS / Linux / Android (Termux)
cd "$(dirname "$0")" || exit 1
for py in python3 python; do
  if command -v "$py" >/dev/null 2>&1; then
    # Termux เปิดเบราว์เซอร์ของมือถือให้เอง
    if [ -n "$TERMUX_VERSION" ] && command -v termux-open-url >/dev/null 2>&1; then
      (sleep 1.5; termux-open-url "http://127.0.0.1:${HOPE_PORT:-4777}/app/") &
      exec "$py" hope.py --no-open --port "${HOPE_PORT:-4777}" "$@"
    fi
    exec "$py" hope.py "$@"
  fi
done
echo "ไม่พบ Python 3 · macOS: brew install python · Linux: sudo apt install python3 · Termux: pkg install python"
exit 1
