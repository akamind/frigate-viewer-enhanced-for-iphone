#!/bin/bash
# Shared preparation for Xcode Cloud and a fresh macOS checkout.
set -euo pipefail
cd "$(dirname "$0")/../.."
die() { echo "$*" >&2; exit 1; }
[[ "$(uname -s)" == Darwin ]] || die 'This workspace requires macOS and Xcode.'
[[ -f ios/FrigateViewer.xcworkspace/contents.xcworkspacedata && -f package-lock.json ]] || die 'Incomplete checkout.'
[[ -z "${CI_BUNDLE_ID:-}" || "$CI_BUNDLE_ID" == net.akamind.frigatelocal ]] || die 'Unexpected product selected in Xcode Cloud.'
[[ -z "${CI_XCODE_SCHEME:-}" || "$CI_XCODE_SCHEME" == FrigateViewer ]] || die 'Select the FrigateViewer scheme.'
if [[ "${CI_XCODEBUILD_ACTION:-}" == archive ]]; then
  [[ "${CI_BUILD_NUMBER:-}" =~ ^[0-9]+$ && "$CI_BUILD_NUMBER" -ge 3 ]] || die 'Select a free Next Build Number of 3 or higher in Xcode Cloud settings.'
fi
team="${CI_TEAM_ID:-${TEAM_ID:-}}"
[[ "$team" =~ ^[A-Z0-9]{10}$ ]] || die 'Select a signing team or pass TEAM_ID for local setup.'
[[ ! -L ios/Signing.local.xcconfig && ! -L ios/.xcode.env.local ]] || die 'Unexpected symlink in local configuration.'
(umask 077; printf 'DEVELOPMENT_TEAM = %s\n' "$team" > ios/Signing.local.xcconfig)

export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export BUNDLE_VERSION=system COCOAPODS_DISABLE_STATS=1
if [[ "${CI_XCODE_CLOUD:-}" == TRUE || "${CI_XCODE_CLOUD:-}" == true || "${CI_XCODE_CLOUD:-}" == 1 ]]; then
  export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1
  brew install node@22 ruby@3.3
  export PATH="$(brew --prefix node@22)/bin:$(brew --prefix ruby@3.3)/bin:$PATH"
else
  export PATH="/opt/homebrew/opt/ruby/bin:/usr/local/opt/ruby/bin:$PATH"
fi
node -e 'if (+process.versions.node.split(".")[0] < 18) process.exit(1)' || die 'Install Node.js 18 or later.'
node --version
ruby --version
bundle --version
npm ci --include=dev --ignore-scripts --no-fund --no-audit --prefer-offline
CI=1 npm test -- --runInBand --watchman=false --testTimeout=30000
./node_modules/.bin/tsc --noEmit
bundle check || bundle install --jobs 2 --retry 2
cd ios
bundle exec ruby -rbundler/setup -rlogger -S pod install --deployment
grep -q 'hermes-engine/Pre-built' Pods/Manifest.lock || die 'Expected the prebuilt Hermes framework.'
node ci_scripts/prepare-frameworks.js
# Later Xcode phases get a fresh shell, including the Hermes Release phase.
{
  printf 'export NODE_BINARY=%q\n' "$(command -v node)"
  printf 'export PATH=%q:"$PATH"\n' "$(dirname "$(command -v node)")"
  printf "export EXTRA_PACKAGER_ARGS='--max-workers 2'\n"
} > .xcode.env.local
echo 'FrigateViewer workspace prepared.'
