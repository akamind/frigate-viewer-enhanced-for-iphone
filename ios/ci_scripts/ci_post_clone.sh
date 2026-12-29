#!/bin/bash
# Shared preparation for Xcode Cloud and a fresh macOS checkout.
set -euo pipefail
stage=checkout
trap 'rc=$?; printf "error: post-clone %s failed (line %s, exit %s)\n" "$stage" "$LINENO" "$rc" >&2; exit "$rc"' ERR
step() { stage=$1; printf 'FrigateViewer · %s\n' "$stage"; }
die() { echo "error: post-clone $stage — $*" >&2; exit 1; }
cd "${CI_PRIMARY_REPOSITORY_PATH:-$(dirname "$0")/../..}"
[[ "$(uname -s)" == Darwin ]] || die 'This workspace requires macOS and Xcode.'
[[ -f ios/FrigateViewer.xcworkspace/contents.xcworkspacedata && -f package-lock.json ]] || die 'Incomplete checkout.'
[[ -z "${CI_BUNDLE_ID:-}" || "$CI_BUNDLE_ID" == net.akamind.frigatelocal ]] || die 'Unexpected product selected in Xcode Cloud.'
# Xcode resolves the selected scheme. Dependencies are shared by all actions.
# Check the actual app identifier again in ci_post_xcodebuild.sh for archives.
if [[ "${CI_XCODEBUILD_ACTION:-}" == archive && "${CI_BUILD_NUMBER:-}" =~ ^[012]$ ]]; then
  echo 'warning: Build 2 of version 1.1.0 already exists. Use a free number of 3 or higher for TestFlight.' >&2
fi
step signing
[[ ! -L ios/Signing.local.xcconfig && ! -L ios/.xcode.env.local ]] || die 'Unexpected symlink in local configuration.'
cloud=0
case "${CI_XCODE_CLOUD:-}" in [Tt][Rr][Uu][Ee]|1|YES) cloud=1 ;; esac
if [[ -n "${CI_PRIMARY_REPOSITORY_PATH:-}" && -n "${CI_WORKFLOW_ID:-}" ]]; then cloud=1; fi
if [[ "$cloud" == 1 ]]; then
  # Let the service select its own signing team. A local override is unnecessary.
  echo 'Using automatic signing in Xcode Cloud.'
else
  [[ "${TEAM_ID:-}" =~ ^[A-Z0-9]{10}$ ]] || die 'Pass TEAM_ID for local setup.'
  (umask 077; printf 'DEVELOPMENT_TEAM = %s\n' "$TEAM_ID" > ios/Signing.local.xcconfig)
fi

step toolchain
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export BUNDLE_VERSION=system COCOAPODS_DISABLE_STATS=1
if [[ "$cloud" == 1 ]]; then
  # The node@22 Homebrew bottle can reference a different libsimdjson
  # from the one on the build image. Use the self-contained Node release.
  step node-runtime
  arch=$(uname -m)
  case "$arch" in
    arm64) digest=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
    x86_64) arch=x64; digest=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
    *) die "Unsupported build CPU: $arch" ;;
  esac
  version=v22.24.0
  node_prefix=$(mktemp -d "${CI_WORKSPACE_PATH:-${TMPDIR:-/tmp}}/frigate-node.XXXXXXXX")
  curl -fsSL --proto '=https' --retry 2 --max-time 120 \
    "https://nodejs.org/dist/$version/node-$version-darwin-$arch.tar.gz" -o "$node_prefix/node.tar.gz"
  (cd "$node_prefix" && printf '%s  node.tar.gz\n' "$digest" | shasum -a 256 -c -)
  tar -xzf "$node_prefix/node.tar.gz" -C "$node_prefix" --strip-components=1
  export PATH="$node_prefix/bin:$PATH"
  [[ "$(node --version)" == "$version" ]] || die 'Incorrect Node release.'
  step ruby-runtime
  export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_INSTALL_CLEANUP=1
  ruby_prefix=$(brew --prefix ruby@3.3)
  if [[ ! -x "$ruby_prefix/bin/ruby" ]]; then brew install ruby@3.3; fi
  export PATH="$ruby_prefix/bin:$PATH"
else
  export PATH="/opt/homebrew/opt/ruby/bin:/usr/local/opt/ruby/bin:$PATH"
fi
step toolchain
node -e 'if (+process.versions.node.split(".")[0] < 18) process.exit(1)' || die 'Node.js 18 or newer must be able to start.'
node --version
npm --version
ruby --version
bundle --version
step npm
npm ci --include=dev --ignore-scripts --no-fund --no-audit --prefer-offline
step Jest
CI=1 npm test -- --runInBand --watchman=false --testTimeout=30000
step TypeScript
./node_modules/.bin/tsc --noEmit
step Bundler
bundle check || bundle install --jobs 2 --retry 2
step CocoaPods
cd ios
# Yoga's local podspec generates a header list from the checkout. The lockfile
# records the Cloud runner's result. Local Macs can regenerate this metadata.
if [[ "$cloud" == 1 ]]; then
  bundle exec ruby -rbundler/setup -rlogger -S pod install --deployment
else
  bundle exec ruby -rbundler/setup -rlogger -S pod install
fi
step frameworks
grep -q 'hermes-engine/Pre-built' Pods/Manifest.lock || die 'Expected the prebuilt Hermes framework.'
node ci_scripts/prepare-frameworks.js
# Later Xcode phases get a fresh shell, including the Hermes Release phase.
{
  printf 'export NODE_BINARY=%q\n' "$(command -v node)"
  printf 'export PATH=%q:"$PATH"\n' "$(dirname "$(command -v node)")"
  printf "export EXTRA_PACKAGER_ARGS='--max-workers 2'\n"
} > .xcode.env.local
echo 'FrigateViewer workspace prepared.'
