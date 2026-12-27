#!/bin/zsh
set -euo pipefail
cd -- "${0:A:h}"

# Prefer the configured Xcode if it has an iPhone SDK. Do not change
# xcode-select or accept any license on the user's behalf.
check_iphone_sdk() {
  if ! xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1; then
    if [[ -d /Applications/Xcode.app/Contents/Developer ]]; then
      export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
    fi
  fi
  xcrun --sdk iphoneos --show-sdk-path >/dev/null 2>&1 &&
    xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1
}

if ! check_iphone_sdk; then
  if [[ ! -t 0 ]]; then
    print -u2 'É preciso instalar e abrir o Xcode completo com suporte ao iOS. Execute este arquivo pelo Finder.'
    exit 1
  fi
  if [[ ! -d /Applications/Xcode.app ]]; then
    print 'Clique em Obter e Instalar na App Store. Confirme na janela da Apple se for solicitado.'
    open 'macappstore://apps.apple.com/br/app/xcode/id497799835' 2>/dev/null ||
      open 'https://apps.apple.com/br/app/xcode/id497799835' ||
      print 'Abra a App Store e procure Xcode, publicado pela Apple.'
    read -r '?Quando o download e a instalação terminarem, pressione Enter aqui. '
  fi
  if [[ -d /Applications/Xcode.app ]]; then
    open /Applications/Xcode.app || print 'Abra o Xcode pelo Finder.'
  fi
  print 'Abra o Xcode, conclua a configuração inicial e escolha o suporte ao iOS.'
  read -r '?Quando a configuração terminar, pressione Enter para preparar o Frigate Local. '
  if ! check_iphone_sdk; then
    print -u2 'O Xcode ou o suporte ao iPhone ainda não está pronto. Conclua a configuração e execute este arquivo novamente.'
    exit 1
  fi
fi
xcodebuild -version
xcrun --sdk iphoneos --show-sdk-path

export PATH="/opt/homebrew/opt/ruby/bin:/usr/local/opt/ruby/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v npm >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' ; then
  print -u2 'O projeto precisa de Node.js 18 ou mais recente e npm.'
  exit 1
fi
if ! command -v bundle >/dev/null; then
  print -u2 'É necessário instalar Ruby com Bundler para preparar o CocoaPods.'
  exit 1
fi

print 'Preparando as dependências JavaScript...'
if [[ ! -x node_modules/.bin/react-native || ! -f node_modules/@lunarr/vlc-player/package.json ]]; then
  # The lockfile uses SSH for one public GitHub dependency.
  GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.https://github.com/.insteadOf \
    GIT_CONFIG_VALUE_0=ssh://git@github.com/ npm ci --no-fund --no-audit
fi
npm test -- --runInBand --watchman=false
print 'Preparando as dependências do iOS...'
bundle check || bundle install
(
  cd ios
  bundle exec ruby -rbundler/setup -rlogger -S pod install
)

print 'No Xcode, abra Signing & Capabilities do target FrigateViewer e selecione seu Team.'
print 'Conecte o iPhone, selecione o aparelho e execute com ⌘R.'
open -a Xcode ios/FrigateViewer.xcworkspace
