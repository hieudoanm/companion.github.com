#!/usr/bin/env bash
# Build the release .app and package it as a compressed macOS DMG plus a
# SHA-256 sidecar, matching the artifact layout consumed by scripts/install.sh.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST="$APP_DIR/target/dist"
APP="$DIST/GitHub Companion.app"
STAGE="$DIST/dmg-stage"
DMG="$DIST/github-companion-macos-arm64.dmg"

"$APP_DIR/scripts/package-app.sh"
[ -d "$APP" ] || { echo "missing app bundle: $APP" >&2; exit 1; }

rm -rf "$STAGE" "$DMG" "$DMG.sha256"
mkdir -p "$STAGE"
cp -R "$APP" "$STAGE/"
ln -s /Applications "$STAGE/Applications"
hdiutil create \
  -volname "GitHub Companion" \
  -srcfolder "$STAGE" \
  -ov \
  -format UDZO \
  "$DMG"
shasum -a 256 "$DMG" | awk '{print $1"  github-companion-macos-arm64.dmg"}' > "$DMG.sha256"

echo "Wrote $DMG"
echo "Wrote $DMG.sha256"
