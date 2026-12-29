# Build Frigate Viewer Enhanced for iPhone

[Português](../INSTALAR-iPhone.md) · [Overview](../README.md)

Use a Mac with Xcode and iOS platform support. Open Xcode once to finish its first-run setup. For a physical device, add your Apple account under **Xcode → Settings → Apple Accounts**. You also need Git, Node.js 18 or newer, npm, Ruby and Bundler.

For the cloud build, see [Xcode Cloud](XCODE-CLOUD.md).

## Install dependencies

In a fresh checkout, open Terminal at the project root. The one-command setup is `zsh ./Preparar-iPhone.command`. It checks the toolchain, installs missing dependencies, runs the tests and opens Xcode. The prompts are in Portuguese. For manual setup, run the following commands instead.

```sh
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
npm ci --include=dev --ignore-scripts --no-fund --no-audit
npm test -- --runInBand --watchman=false --testTimeout=30000
./node_modules/.bin/tsc --noEmit
BUNDLE_VERSION=system bundle install
(cd ios && bundle exec ruby -rbundler/setup -rlogger -S pod install && node ci_scripts/prepare-frameworks.js)
open ios/FrigateViewer.xcworkspace
```

The npm lock file pins the charts package to a GitHub archive with an integrity check. The Ruby command loads the logger before CocoaPods.

## Run the app

Select the **FrigateViewer** scheme. For a simulator, select an iPhone simulator and run. For a physical iPhone with iOS 15 or newer, follow these steps.

1. Select the **FrigateViewer** project, then the **FrigateViewer** application target. Open **Signing & Capabilities**.
2. Enable automatic signing and choose your team. Keep the registered bundle ID for updates. For a separate app, use a unique ID you control. Keep your team and identifier local to your checkout.
3. Connect and unlock the iPhone, confirm trust and enable Developer Mode if iOS requests it. Choose the device as the run destination and press **⌘R**. The shared scheme runs Release with an embedded JavaScript bundle.
4. Open **Frigate Local** and allow local network access if needed. Add your Frigate server and save your settings.

Keep the same signing team and bundle ID for upgrades. If the development profile expires, build and run again from Xcode. This project includes no signing credentials or preconfigured server. Firebase configuration is unnecessary for the iOS build.

The 1.1 build adds native iOS views and a bundled WebRTC page. Rebuild the iOS target when upgrading from 1.0. [Configure live video and review recordings](1.1.md#english).

## Quick smoke test

- Swipe left on the video to open **Recordings**. Play the latest available recording. Select 15 minutes and open a slot without an event. Check the time range in the player. Try an empty range too.
- Tap the video to start **Live**, switch connections, rotate and toggle full screen. Confirm sound on a feed with audio. On a supported iPhone, tap **PiP**, wait for the window, then go Home. Check for changing frames, pause and restore the app.

- Swipe right for **Events**, switch filters while events load and scroll through several pages. Check timestamps and event order.
- Open a clip, pause, seek, resume, rotate and close the player during a second download. Check that the next playback starts normally.
- On a test server, simulate an interrupted download. Tap **Try again** once connectivity returns. Look for the failed and successful requests in **App diagnostics**.
