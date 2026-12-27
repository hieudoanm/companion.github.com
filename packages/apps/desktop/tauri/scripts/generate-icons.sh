#!/usr/bin/env bash
# Regenerate the Tauri bundle icons from the canonical desktop app-icon SVG.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$APP_DIR/../../../.." && pwd)"
SOURCE="$REPO_ROOT/assets/branding/svg/app-icon.svg"
OUTPUT="$APP_DIR/src-tauri/icons"

command -v pnpm >/dev/null 2>&1 || {
  echo "error: pnpm is required" >&2
  exit 1
}
[[ -f "$SOURCE" ]] || {
  echo "error: icon source not found: $SOURCE" >&2
  exit 1
}

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

(
  cd "$APP_DIR"
  pnpm exec tauri icon "$SOURCE" -o "$TMP"
)

mkdir -p "$OUTPUT"
for icon in 32x32.png 128x128.png '128x128@2x.png' icon.icns icon.ico icon.png; do
  cp "$TMP/$icon" "$OUTPUT/$icon"
done

echo "Wrote desktop icons to $OUTPUT"
