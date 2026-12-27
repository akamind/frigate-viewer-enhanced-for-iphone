# Frigate Viewer Enhanced for iPhone changes

## 1.1.0 — December 27, 2026

[Live and recording guide](docs/1.1.md) · [Guia em português](docs/1.1.md#português) · [Screenshots](docs/SCREENSHOTS.md)

- Tap the video for **Live**, swipe right for **Events** or swipe left for **Recordings**. VoiceOver offers equivalent actions.
- Play the latest available recording using the camera archive index. Select the last 5, 15, 30 or 60 minutes or enter a local date and time range up to 24 hours. Download one clip of up to five minutes at a time without an event ID.
- Use RTSP over TCP, WebRTC or MSE with optional audio, rotation and full-screen controls. Automatic mode prefers MSE for domain names and RTSP on local addresses. JPEG remains available when streams fail.
- Prepare muted video for up to two visible cameras. Move the existing native player into Live when a camera is opened. Turn preparation off in the server settings to reduce network and battery use.
- Open a silent, lower-resolution live preview with the iPhone Picture in Picture button. The preview uses updated JPEGs while the full player is stopped.
- Add local diagnostic codes for stream preparation, negotiation, reuse, fallback, PiP and time-based recordings. Extend the download deadline for time-based recordings to 10 minutes while retaining a 25-second no-progress limit.
- Credit the fork maintainer and the original project separately on the Author screen, with links to both repositories.
- Declare the generated JavaScript bundle to Xcode so incremental builds include it when signing.

### Validation for 1.1

All 137 Jest tests and the TypeScript check passed. Release builds compiled for the simulator and a physical iPhone. Simulator checks with synthetic media covered reuse of RTSP, WebRTC and MSE players, audio controls, rotation, full screen, fallback to JPEG, playback without an event and an empty period. Additional UI checks covered both swipe directions, finding footage from an earlier hour, and opening the Author screen. The simulator reported that PiP was unsupported and returned to the live stream. PiP opened successfully on a physical iPhone. The test fixture and signing assets stay outside this source release.

## 1.0.0 — December 27, 2026

First source release of this fork, based on [Viewer for Frigate at 0aa7954](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3). Fork release numbers are independent of the App Store version.

- Adopted a UIKit scene for launch and reconnection. The iOS target now starts at iOS 15.
- Restored camera-to-events navigation with separate Events and Live actions. Updated event cards, playback controls, filters, settings and retry actions.
- Serialized event page requests, discarded stale responses and corrected numeric durations.
- Waited for a measured VLC surface before playing. Added download validation, timeouts, progress and recovery after failures.
- Reduced the number of initial event rows and paused hidden camera updates.
- Added local diagnostics with opt-in sharing. Disabled Firebase on iOS and excluded server profiles from manual reporting attributes on Android.

### Validation

All 44 Jest tests and the TypeScript check passed after a clean npm install. During development, two iOS 27.3 simulator runs with an instrumented test build and synthetic H.264 media exercised camera navigation, playback, settings, filters and a failed download followed by successful retry. The development build also ran on a physical iPhone. Screenshots use only synthetic media.

The simulator fixture and signing assets are outside the source release. The fork still needs Android device testing and quantitative performance measurements. See the [manual checks](docs/BUILD.md#quick-smoke-test) for testing your build.
