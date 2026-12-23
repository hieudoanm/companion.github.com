#!/usr/bin/env bash
set -euo pipefail

BASE_URL="https://github.com/hieudoanm/companion.github.com/releases/latest/download"

# Release asset names produced by CI:
#   github-companion-v{2,3}.{zip,xpi,crx}
#   github-companion-macos-arm64.dmg[.sha256]
ZIP_V3="$BASE_URL/github-companion-v3.zip"
XPI_V3="$BASE_URL/github-companion-v3.xpi"
ZIP_V2="$BASE_URL/github-companion-v2.zip"
DESKTOP_DMG="$BASE_URL/github-companion-macos-arm64.dmg"

ts() { date '+%Y-%m-%dT%H:%M:%S%z'; }

log()   { printf '[%s] [INFO ] %s\n' "$(ts)" "$*"; }
warn()  { printf '[%s] [WARN ] %s\n' "$(ts)" "$*" >&2; }
error() { printf '[%s] [ERROR] %s\n' "$(ts)" "$*" >&2; }
die()   { error "$*"; exit 1; }

usage() {
  cat <<'EOF'
Usage: install.sh [--chrome|--firefox|--legacy|--desktop|--all] [DEST]

  --chrome     Download and unpack the MV3 extension
               (v3/github-companion.zip) for
               Chrome/Edge/Chromium (default)
  --firefox    Download the MV3 extension (.xpi) for Firefox ≥ 109
  --legacy     Download the MV2 extension (.zip) for older browsers
               without Manifest V3 support
  --desktop    Download the native macOS (Apple Silicon) Rune app
               (github-companion-macos-arm64.dmg) into /Applications
  --all        Install both --chrome and --firefox

DEST is the extension directory for --chrome/--legacy, or the download
directory for --firefox. For --desktop it is the install directory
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
    --desktop) MODE=desktop; INSTALL_ALL=0 ;;
    --all)     INSTALL_ALL=1 ;;
    -h|--help) usage 0 ;;
    --*)       die "Unknown flag: $arg" ;;
    *)         [ -z "$DEST" ] && DEST="$arg" || die "Unexpected argument: $arg" ;;
  esac
done

log "Detected OS: $(uname -s) ($(uname -m))"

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
  local tmp
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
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
  local tmp
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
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

# --- Desktop app (native Rune .app, macOS arm64) ------------------------------
install_desktop() {
  [ "$(uname -s)" = "Darwin" ] || die "--desktop requires macOS"
  [ "$(uname -m)" = "arm64" ] || die "--desktop release is Apple Silicon only"
  local dir="$DEST"
  if [ -z "$dir" ]; then
    dir="/Applications"
    [ -w "$dir" ] || dir="$HOME/Applications"
  fi
  mkdir -p "$dir"
  local tmp
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  download "$DESKTOP_DMG" "$tmp/github-companion-macos-arm64.dmg"
  download "$DESKTOP_DMG.sha256" "$tmp/github-companion-macos-arm64.dmg.sha256"
  local expected actual
  expected="$(awk '{print $1}' "$tmp/github-companion-macos-arm64.dmg.sha256")"
  actual="$(shasum -a 256 "$tmp/github-companion-macos-arm64.dmg" | awk '{print $1}')"
  [ "$expected" = "$actual" ] || die "checksum mismatch: expected $expected, got $actual"
  hdiutil attach "$tmp/github-companion-macos-arm64.dmg" -mountpoint "$tmp/mnt" -nobrowse -quiet
  pkill -f "github-companion" 2>/dev/null || true
  rm -rf "$dir/GitHub Companion.app"
  cp -R "$tmp/mnt/GitHub Companion.app" "$dir/GitHub Companion.app"
  hdiutil detach "$tmp/mnt" -quiet
  xattr -dr com.apple.quarantine "$dir/GitHub Companion.app" 2>/dev/null || true
  log "Installed $dir/GitHub Companion.app"
  cat <<EOF

Next steps:
  1. Launch "GitHub Companion" from $dir (or Spotlight)
  2. Enter a GitHub token on first run — it is kept in memory only
EOF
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
    desktop) install_desktop ;;
  esac
fi
