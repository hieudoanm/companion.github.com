#!/usr/bin/env bash
# Build the Tauri desktop app and install the .app into /Applications (or
# ~/Applications), then launch it.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$APP_DIR/../../../.." && pwd)"

command -v pnpm >/dev/null 2>&1 || {
  echo "pnpm is required. Install it first: https://pnpm.io/installation" >&2
  exit 1
}

(cd "$REPO_ROOT" && pnpm install --frozen-lockfile)
(cd "$APP_DIR" && pnpm exec tauri build --bundles app)

APP_SOURCE="$APP_DIR/src-tauri/target/release/bundle/macos/GitHub Companion (Tauri).app"
if [ ! -d "$APP_SOURCE" ]; then
  echo "Built app bundle not found: $APP_SOURCE" >&2
  exit 1
fi

osascript -e 'tell application "GitHub Companion (Tauri)" to quit' 2>/dev/null || true
pkill -f "github-companion-desktop$" 2>/dev/null || true
sleep 0.5

DEST="/Applications"
if [ ! -w "$DEST" ]; then
  DEST="$HOME/Applications"
  mkdir -p "$DEST"
fi
rm -rf "$DEST/GitHub Companion (Tauri).app"
cp -R "$APP_SOURCE" "$DEST/GitHub Companion (Tauri).app"
xattr -dr com.apple.quarantine "$DEST/GitHub Companion (Tauri).app" 2>/dev/null || true
open "$DEST/GitHub Companion (Tauri).app"
echo "Installed and launched $DEST/GitHub Companion (Tauri).app"
