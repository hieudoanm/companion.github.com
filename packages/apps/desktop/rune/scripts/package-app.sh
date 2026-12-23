#!/usr/bin/env bash
# Build github-companion and stage a macOS .app bundle. Native architecture
# only — this is the local-dev packager.
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$APP_DIR/../../../.." && pwd)"
DIST="$APP_DIR/target/dist"
APP="$DIST/GitHub Companion.app"
ICONSET="$DIST/github-companion.iconset"
ICON_SVG="$REPO_ROOT/assets/branding/svg/logo.svg"

cd "$APP_DIR"
cargo build --release

rm -rf "$ICONSET"
mkdir -p "$ICONSET"
for size in 16 32 128 256 512; do
  rsvg-convert -w "$size" -h "$size" "$ICON_SVG" -o "$ICONSET/icon_${size}x${size}.png"
  rsvg-convert -w "$((size * 2))" -h "$((size * 2))" "$ICON_SVG" -o "$ICONSET/icon_${size}x${size}@2x.png"
done
ICON_ICNS="$DIST/github-companion.icns"
iconutil -c icns "$ICONSET" -o "$ICON_ICNS"

rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$APP_DIR/target/release/github-companion" "$APP/Contents/MacOS/github-companion"
cp "$ICON_ICNS" "$APP/Contents/Resources/github-companion.icns"
chmod +x "$APP/Contents/MacOS/github-companion"

cat > "$APP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleDisplayName</key><string>GitHub Companion</string>
  <key>CFBundleExecutable</key><string>github-companion</string>
  <key>CFBundleIdentifier</key><string>io.github.hieudoanm.companion.github</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleIconFile</key><string>github-companion</string>
  <key>CFBundleName</key><string>GitHub Companion</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>0.0.1</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
</dict>
</plist>
PLIST
printf 'APPL????' > "$APP/Contents/PkgInfo"

codesign --force --sign - "$APP"

# DMG: the app plus an /Applications symlink for drag-install, compressed UDZO.
case "$(uname -m)" in
  arm64)  ARCH="arm64" ;;
  x86_64) ARCH="x86_64" ;;
  *)      ARCH="$(uname -m)" ;;
esac
DMG="$DIST/github-companion-macos-$ARCH.dmg"
STAGING="$DIST/dmg-staging-$ARCH"
rm -rf "$DMG" "$DMG.sha256" "$STAGING"
mkdir -p "$STAGING"
cp -R "$APP" "$STAGING/GitHub Companion.app"
ln -sf /Applications "$STAGING/Applications"
hdiutil create \
  -volname "GitHub Companion" \
  -srcfolder "$STAGING" \
  -ov -format UDZO \
  "$DMG"
rm -rf "$STAGING"
shasum -a 256 "$DMG" | sed "s|$DIST/||" > "$DMG.sha256"

echo "Wrote $APP"
echo "Wrote $DMG"
