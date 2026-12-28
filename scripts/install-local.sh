#!/usr/bin/env bash
#
# install-local.sh — Build (if needed) and install the companion.github.com browser
# extension from this checkout.
#
# Unlike install.sh (which downloads a prebuilt release), this script always
# installs artifacts produced by the local working tree, making it suitable
# for development and testing local changes.
#
# Usage:
#   ./scripts/install-local.sh [--chrome|--firefox|--legacy|--desktop-rune|--desktop-tauri|--all] [DEST]
#
#   --desktop-rune builds and installs the native Rust/Rune desktop app
#   (packages/apps/desktop/rune) instead of a browser extension.
#   --desktop-tauri builds and installs the Tauri desktop app as
#   "GitHub Companion (Tauri).app" instead of a browser extension.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BROWSER_DIR="$REPO_ROOT/packages/extensions/browsers"
TYPESCRIPT_DIR="$BROWSER_DIR/typescript"

ts() { date '+%Y-%m-%dT%H:%M:%S%z'; }

log()   { printf '[%s] [INFO ] %s\n' "$(ts)" "$*"; }
warn()  { printf '[%s] [WARN ] %s\n' "$(ts)" "$*" >&2; }
error() { printf '[%s] [ERROR] %s\n' "$(ts)" "$*" >&2; }
die()   { error "$*"; exit 1; }

usage() {
  cat <<'EOF'
Usage: install-local.sh [--chrome|--firefox|--legacy|--desktop-rune|--desktop-tauri|--all] [DEST]

  --chrome     Build the MV3 extension and unpack
               download/github-companion-v3.zip for
               Chrome/Edge/Chromium (default)
  --firefox    Build the MV3 extension and install
               download/github-companion-v3.xpi for Firefox ≥ 109
  --legacy     Build the MV2 extension and unpack
               download/github-companion-v2.zip for older browsers
  --desktop-rune
               Build the native Rust/Rune app
               (packages/apps/desktop/rune) and install
               GitHub Companion.app
  --desktop-tauri
               Build the Tauri app
               (packages/apps/desktop/tauri) and install
               GitHub Companion (Tauri).app
  --all        Build and install both --chrome and --firefox

DEST is the extension directory for --chrome/--legacy, or the download
directory for --firefox.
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

# --- Build the extension ----------------------------------------------------
build_extension() {
  command -v pnpm >/dev/null 2>&1 || die "pnpm not found; install pnpm 12+"
  command -v make >/dev/null 2>&1 || die "make not found"
  log "Installing workspace dependencies (if needed)"
  (cd "$REPO_ROOT" && pnpm install --frozen-lockfile)
  log "Building extension package (webpack + dist + artifacts)"
  # Add the TypeScript package's node_modules/.bin to PATH so make can find tsc, webpack, etc.
  (cd "$BROWSER_DIR" && PATH="$TYPESCRIPT_DIR/node_modules/.bin:$PATH" make package)
  local xpi_v3="$BROWSER_DIR/download/github-companion-v3.xpi"
  local zip_v3="$BROWSER_DIR/download/github-companion-v3.zip"
  local zip_v2="$BROWSER_DIR/download/github-companion-v2.zip"
  [[ -f "$xpi_v3" ]] || die "Expected $xpi_v3 after make package"
  [[ -f "$zip_v3" ]] || die "Expected $zip_v3 after make package"
  [[ -f "$zip_v2" ]] || die "Expected $zip_v2 after make package"
}

# --- Chrome/Edge/Chromium (MV3 .zip, unpacked) ------------------------------
install_chrome() {
  build_extension
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/.local/share/companion.github.com/chrome-extension"
  mkdir -p "$dir"
  unzip -q -o "$BROWSER_DIR/download/github-companion-v3.zip" -d "$dir"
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
  build_extension
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/Downloads"
  mkdir -p "$dir"
  cp "$BROWSER_DIR/download/github-companion-v3.xpi" \
    "$dir/github-companion-v3.xpi"
  log "Installed $dir/github-companion-v3.xpi"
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
  build_extension
  local dir="$DEST"
  [ -z "$dir" ] && dir="$HOME/.local/share/companion.github.com/legacy-extension"
  mkdir -p "$dir"
  unzip -q -o "$BROWSER_DIR/download/github-companion-v2.zip" -d "$dir"
  log "Unpacked MV2 extension to $dir"
  cat <<EOF

Next steps (legacy Chromium browsers):
  1. Open chrome://extensions (or edge://extensions, brave://extensions)
  2. Enable "Developer mode"
  3. Click "Load unpacked" and pick:
       $dir
EOF
}

# --- Desktop app (native Rust/Rune) -------------------------------------------
install_desktop_rune() {
  local rune_dir="$REPO_ROOT/packages/apps/desktop/rune"
  [ -f "$rune_dir/scripts/install-local.sh" ] ||
    die "Rune installer not found: $rune_dir/scripts/install-local.sh"
  bash "$rune_dir/scripts/install-local.sh"
}

# --- Desktop app (Tauri) ------------------------------------------------------
install_desktop_tauri() {
  local tauri_dir="$REPO_ROOT/packages/apps/desktop/tauri"
  [ -f "$tauri_dir/scripts/install-local.sh" ] ||
    die "Tauri installer not found: $tauri_dir/scripts/install-local.sh"
  bash "$tauri_dir/scripts/install-local.sh"
}

# --- Dispatch ---------------------------------------------------------------
if [[ "$MODE" == "desktop-rune" ]]; then
  install_desktop_rune
elif [[ "$MODE" == "desktop-tauri" ]]; then
  install_desktop_tauri
elif [[ "$INSTALL_ALL" -eq 1 ]]; then
  install_chrome
  install_firefox
else
  case "$MODE" in
    chrome)  install_chrome ;;
    firefox) install_firefox ;;
    legacy)  install_legacy ;;
  esac
fi
