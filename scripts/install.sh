#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${GITHUB_COMPANION_RELEASE_BASE_URL:-https://github.com/hieudoanm/companion.github.com/releases/latest/download}"

# Release asset names produced by CI:
#   github-companion-v{2,3}.{zip,xpi,crx}
#   github-companion-<apple-triple>.dmg[.sha256]
#   github-companion-tauri-macos-arm64.dmg[.sha256]
ZIP_V3="$BASE_URL/github-companion-v3.zip"
XPI_V3="$BASE_URL/github-companion-v3.xpi"
ZIP_V2="$BASE_URL/github-companion-v2.zip"
case "$(uname -m)" in
  arm64)  RUNE_APPLE_TRIPLE="aarch64-apple-darwin" ;;
  x86_64) RUNE_APPLE_TRIPLE="x86_64-apple-darwin" ;;
  *)      RUNE_APPLE_TRIPLE="aarch64-apple-darwin" ;;
esac
DESKTOP_RUNE_DMG="$BASE_URL/github-companion-${RUNE_APPLE_TRIPLE}.dmg"
DESKTOP_TAURI_DMG="$BASE_URL/github-companion-tauri-macos-arm64.dmg"

ts() { date '+%Y-%m-%dT%H:%M:%S%z'; }

log()   { printf '[%s] [INFO ] %s\n' "$(ts)" "$*"; }
warn()  { printf '[%s] [WARN ] %s\n' "$(ts)" "$*" >&2; }
error() { printf '[%s] [ERROR] %s\n' "$(ts)" "$*" >&2; }
die()   { error "$*"; exit 1; }

usage() {
  cat <<'EOF'
Usage: install.sh [--chrome|--firefox|--legacy|--desktop-rune|--desktop-tauri|--all] [DEST]

  --chrome     Download and unpack the MV3 extension
               (v3/github-companion.zip) for
               Chrome/Edge/Chromium (default)
  --firefox    Download the MV3 extension (.xpi) for Firefox ≥ 109
  --legacy     Download the MV2 extension (.zip) for older browsers
               without Manifest V3 support
  --desktop-rune
               Download the native macOS Rune app for this architecture
               (github-companion-<apple-triple>.dmg) into /Applications
  --desktop-tauri
               Download the macOS (Apple Silicon) Tauri app
               (github-companion-tauri-macos-arm64.dmg) into /Applications
  --all        Install both --chrome and --firefox

DEST is the extension directory for --chrome/--legacy, or the download
directory for --firefox. For desktop installs it is the install directory
(default: /Applications, falling back to ~/Applications).
EOF
  exit "${1:-0}"
}

# --- Parse arguments -------------------------------------------------------
MODE=chrome
DEST=""
INSTALL_ALL=0
for arg in "$@"; do
  case "$arg" in
    --chrome)  MODE=chrome; INSTALL_ALL=0 ;;
    --firefox) MODE=firefox; INSTALL_ALL=0 ;;
    --legacy)  MODE=legacy; INSTALL_ALL=0 ;;
    --desktop|--desktop-rune) MODE=desktop-rune; INSTALL_ALL=0 ;;
    --desktop-tauri) MODE=desktop-tauri; INSTALL_ALL=0 ;;
    --all)     INSTALL_ALL=1 ;;
    -h|--help) usage 0 ;;
    --*)       die "Unknown flag: $arg" ;;
    *)
      if [ -z "$DEST" ]; then
        DEST="$arg"
      else
        die "Unexpected argument: $arg"
      fi
      ;;
  esac
done

log "Detected OS: $(uname -s) ($(uname -m))"

TMP_CLEANUP=""
cleanup() {
  [ -z "${TMP_CLEANUP:-}" ] || rm -rf "$TMP_CLEANUP"
}
trap cleanup EXIT

download() { # url dest
  log "Downloading $1"
  curl -fsSL --retry 3 --retry-delay 2 "$1" -o "$2"
  log "Downloaded $(wc -c < "$2" | tr -d ' ') bytes"
}

# --- Chrome/Edge/Chromium (MV3 .zip, unpacked) ------------------------------
install_chrome() {
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/.local/share/companion.github.com/chrome-extension"
  mkdir -p "$dir"
  TMP_CLEANUP="$(mktemp -d)"
  local tmp="$TMP_CLEANUP"
  download "$ZIP_V3" "$tmp/github-companion-v3.zip"
  unzip -q -o "$tmp/github-companion-v3.zip" -d "$dir"
  log "Unpacked extension to $dir"
  cat <<EOF

Next steps (Chrome/Edge/Chromium):
  1. Open chrome://extensions (or edge://extensions, brave://extensions)
  2. Enable "Developer mode"
  3. Click "Load unpacked" and pick:
       $dir
EOF
}

# --- Firefox (MV3 .xpi) -----------------------------------------------------
install_firefox() {
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/Downloads"
  mkdir -p "$dir"
  download "$XPI_V3" "$dir/github-companion-v3.xpi"
  cat <<EOF

Next steps (Firefox ≥ 109):
  1. Open about:debugging#/runtime/this-firefox
  2. Click "Load Temporary Add-on…" and pick:
       $dir/github-companion-v3.xpi
  For a permanent install, the .xpi must be signed — self-hosted unsigned
  extensions are not accepted by release Firefox.
EOF
}

# --- Legacy browsers (MV2 .zip, unpacked) ------------------------------------
install_legacy() {
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/.local/share/companion.github.com/legacy-extension"
  mkdir -p "$dir"
  TMP_CLEANUP="$(mktemp -d)"
  local tmp="$TMP_CLEANUP"
  download "$ZIP_V2" "$tmp/github-companion-v2.zip"
  unzip -q -o "$tmp/github-companion-v2.zip" -d "$dir"
  log "Unpacked MV2 extension to $dir"
  cat <<EOF

Next steps (legacy Chromium browsers):
  1. Open chrome://extensions (or edge://extensions, brave://extensions)
  2. Enable "Developer mode"
  3. Click "Load unpacked" and pick:
       $dir
EOF
}

# --- Desktop apps (.app, macOS arm64) -----------------------------------------
install_desktop_dmg() {
  local flag="$1"
  local dmg_url="$2"
  local app_name="$3"
  local process_pattern="$4"
  local dmg_file="${dmg_url##*/}"

  [ "$(uname -s)" = "Darwin" ] || die "$flag requires macOS"
  [ "$(uname -m)" = "arm64" ] || die "$flag release is Apple Silicon only"
  local dir="$DEST"
  if [ -z "$dir" ]; then
    dir="/Applications"
    [ -w "$dir" ] || dir="$HOME/Applications"
  fi
  mkdir -p "$dir"
  TMP_CLEANUP="$(mktemp -d)"
  local tmp="$TMP_CLEANUP"
  download "$dmg_url" "$tmp/$dmg_file"
  download "$dmg_url.sha256" "$tmp/$dmg_file.sha256"
  local expected actual
  expected="$(awk '{print $1}' "$tmp/$dmg_file.sha256")"
  actual="$(shasum -a 256 "$tmp/$dmg_file" | awk '{print $1}')"
  [ "$expected" = "$actual" ] || die "checksum mismatch: expected $expected, got $actual"
  hdiutil attach "$tmp/$dmg_file" -mountpoint "$tmp/mnt" -nobrowse -quiet
  osascript -e "tell application \"$app_name\" to quit" >/dev/null 2>&1 || true
  pkill -f "$process_pattern" 2>/dev/null || true
  sleep 0.5
  rm -rf "$dir/$app_name.app"
  cp -R "$tmp/mnt/$app_name.app" "$dir/$app_name.app"
  hdiutil detach "$tmp/mnt" -quiet
  xattr -dr com.apple.quarantine "$dir/$app_name.app" 2>/dev/null || true
  log "Installed $dir/$app_name.app"
  cat <<EOF

Next steps:
  1. Launch "$app_name" from $dir (or Spotlight)
  2. Enter a GitHub token on first run — it is kept locally
EOF
}

install_desktop_rune() {
  install_desktop_dmg "--desktop-rune" "$DESKTOP_RUNE_DMG" "GitHub Companion" "github-companion$"
}

install_desktop_tauri() {
  install_desktop_dmg "--desktop-tauri" "$DESKTOP_TAURI_DMG" "GitHub Companion (Tauri)" "github-companion-desktop$"
}

# --- Dispatch ---------------------------------------------------------------
if [[ "$INSTALL_ALL" -eq 1 ]]; then
  install_chrome
  install_firefox
else
  case "$MODE" in
    chrome)  install_chrome ;;
    firefox) install_firefox ;;
    legacy)  install_legacy ;;
    desktop-rune) install_desktop_rune ;;
    desktop-tauri) install_desktop_tauri ;;
  esac
fi
