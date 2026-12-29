#!/usr/bin/env bash
# Build GitHub Companion and install the .app into /Applications (or
# ~/Applications), then launch it.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
"$APP_DIR/scripts/package-app.sh"

osascript -e 'tell application "GitHub Companion" to quit' 2>/dev/null || true
pkill -f "github-companion$" 2>/dev/null || true
sleep 0.5

DEST="/Applications"
if [ ! -w "$DEST" ]; then
  DEST="$HOME/Applications"
  mkdir -p "$DEST"
fi
rm -rf "$DEST/GitHub Companion.app"
cp -R "$APP_DIR/target/dist/GitHub Companion.app" "$DEST/GitHub Companion.app"
xattr -dr com.apple.quarantine "$DEST/GitHub Companion.app" 2>/dev/null || true
open "$DEST/GitHub Companion.app"
echo "Installed and launched $DEST/GitHub Companion.app"
