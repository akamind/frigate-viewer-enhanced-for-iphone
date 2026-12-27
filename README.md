<p align="center"><img src="ios/FrigateViewer/Images.xcassets/AppIcon.appiconset/180.png" width="72" alt=""></p>

# Frigate Viewer Enhanced

[Português do Brasil](README.pt-BR.md) · [iPhone setup](#build-for-iphone) · [Troubleshooting](#when-a-clip-wont-play) · [Privacy](PRIVACY-POLICY.md)

Browse events from your own [Frigate NVR](https://frigate.video/) on iPhone. Tap a camera to see its history, open a recording, or jump straight to the live preview. This independent fork of [Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer) installs as **Frigate Local**.

| Cameras | Event history | Playback | App diagnostics |
| :---: | :---: | :---: | :---: |
| ![Camera cards with Events and Live buttons](docs/screenshots/cameras.png) | ![Events for one camera with durations](docs/screenshots/events.png) | ![Clip paused after retry](docs/screenshots/playback.png) | ![A failed download followed by successful playback](docs/screenshots/diagnostics.png) |

*Simulator screenshots in Brazilian Portuguese. All camera feeds, events and names are synthetic.*

## What's different

- **Camera navigation.** Tap the image or name for events by default. Separate Events and Live actions stay available if you change the tap preference.
- **Event history.** Scrolling through long lists skips duplicate IDs. Changing filters discards responses from the previous query.
- **Playback.** The iOS player waits for a visible, measured surface before opening the file. Stalled downloads and startup failures offer [an explicit retry](docs/screenshots/failure.png).
- **Less background work.** Camera thumbnails pause when the list is covered or the app is in the background. Event lists render fewer rows up front.
- **Local diagnostics.** Review the last 160 entries, filter by failure, clip or connection, and choose what to share.

## Build for iPhone

You need a Mac with Xcode and iOS support, Node.js 18 or newer, npm, Ruby, Bundler and a signing team for a physical device. The deployment target is iOS 15. The setup helper prompts in Portuguese.

1. [Download and extract the source](https://github.com/akamind/frigate-viewer-enhanced/archive/refs/heads/enhanced.zip), or clone this fork. Open Terminal in the project directory.
2. Run `zsh ./Preparar-iPhone.command` to check Xcode, install dependencies, run Jest and open the workspace. For manual setup, follow [the build guide](docs/BUILD.md).
3. In `ios/FrigateViewer.xcworkspace`, select the **FrigateViewer** target and open **Signing & Capabilities**. Select your team, enable automatic signing and replace `org.example.frigateviewer.enhanced` with a unique bundle identifier you control.
4. Select your iPhone and press **⌘R**. Allow local network access if prompted. Open **Settings**, add your Frigate server and save the settings.

Keep the same team and bundle identifier for future updates. Your App Store installation and its settings remain separate. This source release requires you to build and sign the app yourself.

## When a clip won't play

Try playing the clip again, then open **☰ → App diagnostics → Clips**. A `clip.http` entry shows the HTTP status. A `clip.download.complete` entry followed by `clip.vlc.timeout` points to player startup. See the [diagnostic guide](docs/DIAGNOSTICS.md) for other codes and limits.

For a bug report, include the iOS and Frigate versions, steps to reproduce and the relevant diagnostic codes. Remove identifying information. Keep credentials, camera images, raw server logs and signing files private.

## Scope and credits

This first release focuses on iOS. The Android sources are included but this fork's Android changes have not been tested on a device. iOS live preview uses refreshed images. Pinch zoom remains available for stills. Performance changes have not been benchmarked.

Based on [SP engineering's public source from June 8, 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). Features may differ from the App Store version. This community fork is independent of SP engineering and the Frigate NVR project. The in-app author page credits the original developer. Please [report fork-specific issues here](https://github.com/akamind/frigate-viewer-enhanced/issues).

[GPL-3.0](LICENSE) · [Changes and validation](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)
