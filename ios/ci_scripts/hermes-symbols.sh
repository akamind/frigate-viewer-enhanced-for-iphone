#!/bin/bash
# Only the iPhone Release symbols in the official React Native 0.73.9 archive.
set -euo pipefail
archive=${1:?Pass the path of a FrigateViewer xcarchive}
binary="$archive/Products/Applications/FrigateViewer.app/Frameworks/hermes.framework/hermes"
dest="$archive/dSYMs/hermes.framework.dSYM"
[[ -f "$binary" ]] || exit 1
uuid() {
  xcrun dwarfdump --uuid "$1" | awk '$3 == "(arm64)" {print toupper($2)}'
}
expected=$(uuid "$binary")
[[ -n "$expected" ]] || exit 1
if [[ -e "$dest" || -L "$dest" ]]; then
  [[ "$(uuid "$dest/Contents/Resources/DWARF/hermes")" == "$expected" ]]
  exit
fi
# Update all three pins together when upgrading React Native.
[[ "$expected" == 0E6A9000-9EC9-3A34-A925-509903EF6A1E ]] || exit 1
version=0.73.9
sha=4f0750e2891be89a47af7e91a1600837d3653aa24e8468dd55ef5282c004473b
url="https://repo1.maven.org/maven2/com/facebook/react/react-native-artifacts/$version/react-native-artifacts-$version-hermes-framework-dSYM-release.tar.gz"
temp=$(mktemp -d "${TMPDIR:-/tmp}/frigate-symbols.XXXXXXXX")
trap 'rm -r "$temp"' EXIT
curl -fsSL --proto '=https' --retry 2 --max-time 120 -o "$temp/hermes.tar.gz" "$url"
(cd "$temp" && printf '%s  hermes.tar.gz\n' "$sha" | shasum -a 256 -c -)
tar -xzf "$temp/hermes.tar.gz" -C "$temp" ./iphoneos/hermes.framework.dSYM/Contents/Info.plist ./iphoneos/hermes.framework.dSYM/Contents/Resources/DWARF/hermes
src="$temp/iphoneos/hermes.framework.dSYM"
[[ "$(uuid "$src/Contents/Resources/DWARF/hermes")" == "$expected" ]] || exit 1
mkdir -p "$archive/dSYMs"
mkdir "$dest"
ditto "$src" "$dest"
echo "Hermes Release symbols verified ($expected)"
