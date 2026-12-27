# What changed on iPhone

[Português](MELHORIAS.md) · [Screenshots](SCREENSHOTS.md) · [Build guide](BUILD.md) · [Overview](../README.md)

[Version 1.1](1.1.md#english) adds time-based playback, RTSP, WebRTC, MSE, audio, full screen and PiP. The comparison below documents version 1.0.

This comparison covers [SP engineering's public source from June 8, 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3) and [version 1.0.0 of this fork](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/releases/tag/v1.0.0). The App Store build and other forks may differ.

## From camera to event

| Area | Original source | This fork |
| --- | --- | --- |
| Cameras | Carousel gestures could intercept taps. | Each 16:9 card has separate Events and Live actions. Tapping the image or name opens history by default. You can keep a preference for live preview. |
| Shortcuts | The camera list polled for the latest event during refresh. | The overflow menu loads the latest event on demand and offers label shortcuts. |
| History | Repeated scroll callbacks could request the same page. | Fetch one page at a time. Keep fractional timestamps, filter duplicate IDs, sort newest first and stop when the cursor cannot advance. Retry failed requests in place. |
| Filters | Old results could arrive after a filter change. | Edit camera, label, zone and favorite filters before tapping Apply. A camera-specific history keeps that camera selected. New queries ignore stale responses. |
| Event cards | Numeric durations could display incorrectly and the layout varied with grid size. | Calculate duration in seconds so a 12-second event reads 0:12. Open the available snapshot if an event has no clip. Long press or tap the overflow menu for actions. Deletion requires confirmation. |

The iPhone menu groups destinations into three sections. Changing the main section replaces the current root screen. Opening a camera's history keeps a back path. Seven screens share a header, with larger controls, accessibility labels and loading states. Automatic, light and dark themes and the one-to-three-column setting already existed.

## Playback and sharing

- **Black picture with a moving clock.** The old player could start while the modal was still opening. On iPhone, VLC now receives the file after presentation and a positive width and height measurement. The iOS video surface no longer sits inside a pinch-zoom wrapper. Opened still images and live preview retain pinch zoom.
- **Stalled playback.** The app distinguishes download, preparation and startup. Downloads stop after 25 seconds without progress or three minutes overall. Presentation, layout and VLC startup each have a 15-second guard. Close or retry after a failure.
- **Controls.** Play and pause icons track player state. Seeking while paused preserves the pause. Replay is available at the end.
- **File handling.** Playback and sharing use a common downloader with a temporary file per attempt. It checks HTTP status, media type, size and the first eight bytes of the MP4 or JPEG. This helps catch a login page masquerading as media. Sharing from the player reuses the downloaded file. The list offers cancellation and retry.

Playback still requires the whole clip to download. Header checks cannot guarantee codec support or correct decoding. [See the retry sequence](SCREENSHOTS.md).

## Connections, settings and support

- **Network.** API and login requests check HTTP status and use a 15-second request timeout. The original API could already renew sessions. Concurrent requests for the same Frigate server now share a login attempt. Downloads and live preview also support one retry after a 401 with Frigate authentication.
- **Setup.** Starting without a server opens Settings once. Settings and server forms keep Save and Cancel accessible with the keyboard open. Validation covers host, optional port from 1 to 65535, path and the credentials required by the chosen method. Refresh intervals accept a decimal point or comma.
- **System and storage.** Screens indicate loading and errors, validate responses and offer refresh. While active, System schedules another request 30 seconds after the previous one.
- **App diagnostics.** Up to 160 local entries with filters for failures, clips and connections. Entries cover VLC stages, HTTP status, byte counts, timing, memory warnings and global JavaScript errors. Share the current filter through the system share sheet or clear the full history after confirmation. Native crash reports remain separate.
- **Privacy.** The diagnostic log uses predefined codes and metrics. It excludes URLs, credentials, camera names, event IDs and media. Server logs are separate and may contain private data. iOS runs without Firebase or Crashlytics. Android manual report attributes exclude server profiles. Configured credentials persist through AsyncStorage. [Data handling](../PRIVACY-POLICY.md).
- **Languages.** The English and Portuguese catalogs each gained 61 keys. Portuguese also received wording changes. Some new labels fall back to English in the seven other languages.

## Less work in the background

| Operation | Change |
| --- | --- |
| Opening event history | Initial render count dropped from 30 to 4 items. Subsequent batches have a maximum of 4 and the window spans 5 viewports. The API still requests up to 100 events per page. |
| Camera thumbnails | Refreshes pause when the screen becomes inactive or the app leaves the foreground. Separate requests to measure the same image were removed. |
| Live preview | One JPEG at a time. The next request is scheduled 250 ms after the previous load. Actual frame rate depends on the network and server. This preview does not use RTSP. |
| Photos and clips | Larger snapshots load on demand. The JavaScript signature check reads only the start of the video file. |
| Server logs | Fetch the selected service instead of querying Frigate, go2rtc and nginx together. The screen receives the full response from that service and displays up to the last 500 lines. |

The changes reduce repeated work. There are no comparative measurements of memory usage, battery life or launch speed yet.

## Compatibility and tests

The iOS app uses one UIKit scene and binds its window before starting React Native Navigation. This addresses the launch failure observed on the iOS 27.3 simulator. The project supplies an example bundle identifier, lockfiles, organized icons, a setup script and instructions for Xcode. It targets iOS 15 or newer and embeds JavaScript in Release builds.

The native Android project is unchanged. Shared React Native changes still need validation on Android. All 44 Jest tests, the TypeScript check and an iOS simulator Release build passed. A fresh install opened Settings. Instrumented simulator tests with synthetic media exercised an HTTP 503 download failure, manual retry, HTTP 200 and playback. A development build also ran on a physical iPhone.

## Pull requests

Four independent proposals went to the original repository. The upstream maintainer decides which changes to merge and release.

- [#49 · Fix black iOS clips and synchronize controls](https://github.com/sp-engineering/frigate-viewer/pull/49)
- [#50 · Prevent repeated events and stale pages](https://github.com/sp-engineering/frigate-viewer/pull/50)
- [#51 · Adopt UIScene for iOS launch](https://github.com/sp-engineering/frigate-viewer/pull/51)
- [#52 · Pause hidden camera previews](https://github.com/sp-engineering/frigate-viewer/pull/52)

[Compare the source](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/compare/0aa7954f79c700c71a7399606030fce51df851b3...v1.0.0) · [Diagnostic guide](DIAGNOSTICS.md)
