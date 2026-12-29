#!/bin/bash
# The post-action hook is also called after a failed xcodebuild.
set -euo pipefail
[[ "${CI_XCODEBUILD_ACTION:-}" == archive && "${CI_XCODEBUILD_EXIT_CODE:-1}" == 0 ]] || exit 0
cd "$(dirname "$0")"
archive=${CI_ARCHIVE_PATH:?Missing archive path}
app="$archive/Products/Applications/FrigateViewer.app"
die() { echo "$*" >&2; exit 1; }
field() { /usr/libexec/PlistBuddy -c "Print :$2" "$1"; }
[[ "$(field "$app/Info.plist" CFBundleIdentifier)" == net.akamind.frigatelocal ]] || die 'Wrong bundle identifier.'
for resource in main.jsbundle FVWebRTC.html antfill.ttf antoutline.ttf PrivacyInfo.xcprivacy Assets.car; do
  [[ -s "$app/$resource" ]] || die "Missing iOS resource $resource"
done
plutil -lint "$app/PrivacyInfo.xcprivacy"
xcrun lipo "$app/FrigateViewer" -verify_arch arm64
for fw in "$app"/Frameworks/*.framework; do
  [[ -d "$fw" ]] || continue
  binary="$fw/$(field "$fw/Info.plist" CFBundleExecutable)"
  xcrun lipo "$binary" -verify_arch arm64
  commands=$(xcrun otool -l "$binary")
  if grep -Eq 'segname[[:space:]]+__LLVM' <<< "$commands"; then
    die "Unexpected bitcode in $(basename "$fw")"
  fi
done
# A missing symbol file only affects crash reports. Never substitute mismatched symbols.
if [[ -f "$app/Frameworks/hermes.framework/hermes" ]]; then
  /bin/bash ./hermes-symbols.sh "$archive" || echo 'warning: Hermes symbols unavailable. Retain the archive for diagnostics.' >&2
fi
