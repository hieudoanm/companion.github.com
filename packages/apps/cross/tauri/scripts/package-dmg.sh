#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_DIR="$APP_DIR/src-tauri/target/dist"
DMG_NAME="github-companion-tauri-macos-arm64.dmg"

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm is required to build the Tauri desktop app." >&2
  exit 1
fi

cd "$APP_DIR"
pnpm exec tauri build --bundles dmg

shopt -s nullglob
dmgs=("$APP_DIR/src-tauri/target/release/bundle/dmg"/*.dmg)
if [ "${#dmgs[@]}" -eq 0 ]; then
  echo "Tauri build did not produce a DMG artifact." >&2
  exit 1
fi
source_dmg="$(
  printf '%s\0' "${dmgs[@]}" |
    xargs -0 stat -f '%m %N' |
    sort -rn |
    head -n 1 |
    sed 's/^[0-9][0-9]* //'
)"

mkdir -p "$DIST_DIR"
cp "$source_dmg" "$DIST_DIR/$DMG_NAME"
(cd "$DIST_DIR" && shasum -a 256 "$DMG_NAME" > "$DMG_NAME.sha256")

echo "$DIST_DIR/$DMG_NAME"
