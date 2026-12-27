<p align="center"><img src="ios/FrigateViewer/Images.xcassets/AppIcon.appiconset/180.png" width="72" alt=""></p>

# Frigate Viewer Enhanced for iPhone

[Português do Brasil](README.pt-BR.md) · [Screenshots](docs/SCREENSHOTS.md) · [What's new in 1.1](docs/1.1.md) · [Compared with upstream](docs/CHANGES.md) · [iPhone setup](#build-for-iphone) · [Troubleshooting](#when-a-clip-wont-play) · [Privacy](PRIVACY-POLICY.md)

Watch your [Frigate NVR](https://frigate.video/) cameras live and review video by time, even when there was no event. This independent fork of [Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer) installs on iPhone as **Frigate Local**.

| Cameras | Choose a period | Select a clip | Live view |
| :---: | :---: | :---: | :---: |
| [![Camera and gesture guide](docs/screenshots/cameras.png)](docs/screenshots/cameras.png) | [![Quick ranges and custom dates](docs/screenshots/period.png)](docs/screenshots/period.png) | [![Five-minute slots](docs/screenshots/parts.png)](docs/screenshots/parts.png) | [![RTSP with audio and PiP controls](docs/screenshots/live.png)](docs/screenshots/live.png) |

*Brazilian Portuguese on the iPhone simulator with synthetic video and events.* [See the full gallery](docs/SCREENSHOTS.md).

## Choose what to watch

- **Swipe right →** on the video to open **Events**, or tap the camera name.
- **Swipe left ←** for **Recordings**. Open the latest available recording, choose the last 5, 15, 30 or 60 minutes or set a period up to 24 hours. Review one five-minute slot at a time. Quiet periods require continuous footage that Frigate has retained.
- **Tap the video** to open **Live** with RTSP, WebRTC, MSE or JPEG. Use the audio and full-screen controls or tap **PiP** for a silent floating preview on supported devices. The dashboard prepares up to two visible cameras and hands an open connection to the live player.

[Set up live video and review a recording by time](docs/1.1.md#english)

## What changed from the original repository

Compared with [public master at 0aa7954](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). [See the full comparison](docs/CHANGES.md).

- **Camera navigation.** One gesture guide above the list keeps the video area clear. VoiceOver exposes the camera actions too.
- **Event history.** Scrolling through long lists skips duplicate IDs. Changing filters discards responses from the previous query.
- **Playback.** The iOS player waits for a visible, measured surface before opening the file. Stalled downloads and startup failures offer [an explicit retry](docs/screenshots/failure.png).
- **Less background work.** Camera thumbnails pause when the screen becomes inactive or the app is in the background. The first render draws 4 event items instead of 30. API pages still contain up to 100 events.
- **Local diagnostics.** Review the last 160 entries, filter by failure, clip, live view or connection, and choose what to share.
- **iOS launch.** A UIKit scene now owns the window before React Native starts. This fixes the launch failure observed on the iOS 27.3 simulator.
- **Settings and logs.** Server fields are validated before saving. The server log viewer loads only the selected service and displays up to 500 recent lines.

[Changes proposed upstream](docs/CHANGES.md#pull-requests)

## Build for iPhone

You need a Mac with Xcode and iOS support, Node.js 18 or newer, npm, Ruby, Bundler and a signing team for a physical device. The deployment target is iOS 15. The setup helper prompts in Portuguese.

1. [Download and extract the source](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/archive/refs/heads/enhanced.zip), or clone this fork. Open Terminal in the project directory.
2. Run `zsh ./Preparar-iPhone.command` to check Xcode, install dependencies, run Jest and open the workspace. For manual setup, follow [the build guide](docs/BUILD.md).
3. In `ios/FrigateViewer.xcworkspace`, select the **FrigateViewer** target and open **Signing & Capabilities**. Select your team, enable automatic signing and replace `org.example.frigateviewer.enhanced` with a unique bundle identifier you control.
4. Select your iPhone and press **⌘R**. Allow local network access if prompted. Open **Settings**, add your Frigate server and save the settings.

Keep the same team and bundle identifier for future updates. Your App Store installation and its settings remain separate. This source release requires you to build and sign the app yourself.

## When a clip won't play

Try playing the clip again, then open **☰ → App diagnostics → Clips**. A `clip.http` entry shows the HTTP status. A `clip.download.complete` entry followed by `clip.vlc.timeout` points to player startup. See the [diagnostic guide](docs/DIAGNOSTICS.md) for other codes and limits.

For a bug report, include the iOS and Frigate versions, steps to reproduce and the relevant diagnostic codes. Remove identifying information. Keep credentials, camera images, raw server logs and signing files private.

## Scope and credits

This fork focuses on iOS. The native Android project is unchanged. Shared React Native code also affects Android, which still needs device testing. Performance changes have not been benchmarked.

Based on [SP engineering's public source from June 8, 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). Features may differ from the App Store version. This community fork is independent of SP engineering and the Frigate NVR project. The [Author screen](docs/screenshots/author.png) credits both the fork maintainer and the original developer. Please [report fork-specific issues here](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/issues).

[GPL-3.0](LICENSE) · [Changes and validation](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)
