// No script produzido pelo CocoaPods 1.14.3, atue apenas na cópia que
// será assinada para o dispositivo. Não edite os XCFrameworks de origem.
'use strict';
const fs = require('fs');
const target = 'Pods/Target Support Files/Pods-FrigateViewer/Pods-FrigateViewer-frameworks.sh';
if (!fs.existsSync(target)) process.exit(0);
const text = fs.readFileSync(target, 'utf8');
const needle = '    strip_invalid_archs "$binary"';
const marker = '# Frigate Local | bitcode';
if (text.includes(marker)) process.exit(0);
if (text.split(needle).length !== 2 || text.indexOf('code_sign_if_enabled "', text.indexOf(needle)) < 0) {
  console.warn('O script de incorporação mudou. O archive será verificado antes do envio.');
  process.exit(0);
}
const check = `
    ${marker}
    if [[ "$PLATFORM_NAME" = iphoneos && "$CONFIGURATION" = Release ]]; then
      case "$binary" in
        "$destination"/hermes.framework/hermes|"$destination"/MobileVLCKit.framework/MobileVLCKit)
          if [[ ! -L "$binary" ]] && xcrun otool -l "$binary" | grep -E 'segname[[:space:]]+__LLVM' >/dev/null; then
            echo 'Removendo bitcode da cópia incorporada antes da assinatura…'
            xcrun bitcode_strip "$binary" -r -o "$binary"
          fi ;;
      esac
    fi`;
fs.writeFileSync(target, text.replace(needle, needle + check));
