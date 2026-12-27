# What changed on iPhone

[Português](MELHORIAS.md) · [Screenshots](SCREENSHOTS.md) · [Build guide](BUILD.md) · [Overview](../README.md)

This comparison covers [SP engineering's public iOS source from June 8, 2026](https://github.com/sp-engineering/frigate-viewer/commit/0aa7954f79c700c71a7399606030fce51df851b3) and [version 1.1.0 of this fork](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/releases/tag/v1.1.0). The App Store build and other forks may differ.

## Live video and recordings

| Feature | Original iPhone source | Enhanced for iPhone 1.1 |
| --- | --- | --- |
| **RTSP** | [No RTSP support on iOS](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/README.md#platforms) | Native VLC playback over TCP. Set the RTSP host and port independently of the Frigate API. Defaults to the Frigate host on port **8554**. |
| **WebRTC and MSE** | The [live preview](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/views/camera-preview/LivePreview.tsx#L35) refreshed JPEG images. | WebRTC uses go2rtc for live media. MSE carries video through the Frigate WebSocket, useful behind HTTPS proxies. |
| **Connection choice** | JPEG refresh settings | Save Automatic, RTSP, WebRTC, MSE or JPEG per server. Tap the connection name in the player to try a different mode just for that session. |
| **Dashboard** | Camera thumbnails | Optionally prepare up to two visible streams with sound muted. A badge shows which stream is ready. Opening the camera reuses the player. |
| **Sound and full screen** | Silent JPEG preview | Unmute a stream with an audio track and hide controls in full screen. |
| **Picture in Picture** | No floating live preview | On supported iPhones, keep a silent, lower-resolution JPEG preview above other apps. Returning restores the main player. |
| **Playback by time** | [Clips required an event ID](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/views/camera-event-clip/CameraEventClip.tsx#L223). | Open the latest saved recording, the last 5, 15, 30 or 60 minutes, or a custom period up to 24 hours. Download one MP4 of up to five minutes at a time. |

**How the app chooses a connection**

- Automatic with a local IP, localhost, `.local` or a custom RTSP host → **RTSP → WebRTC → MSE → JPEG**.
- Automatic with other addresses, including a typical HTTPS domain → **MSE → WebRTC → JPEG**.
- Choosing one streaming mode manually tries that mode and falls back directly to **JPEG** if it fails.

RTSP uses the go2rtc restream without the Frigate API login. Use a trusted network or VPN. WebRTC needs a reachable media address. MSE needs WebSocket support, a compatible codec and iOS 17.1 or later.

To review a period without motion, Frigate must have kept continuous video for that time. Searches up to one hour check which slots contain footage.

[Set up a connection](1.1.md#watch-live) · [Review footage by time](1.1.md#find-a-recording-by-time) · [See all four live modes](SCREENSHOTS.md#4-live-connections--conexões-ao-vivo)

## From camera to event

| Area | Original source | This fork |
| --- | --- | --- |
| Cameras | A carousel showed the last event, preview and labels. A setting controlled what tapping the image opened. | Tap the video for **Live**, swipe right for **Events** or left for **Recordings**. Tapping the name opens events. VoiceOver offers equivalent actions. |
| Shortcuts | The camera list polled for the latest event during refresh. | The overflow menu loads the latest event on demand and offers label shortcuts. |
| History | Repeated scroll callbacks could request the same page. | Fetch one page at a time. Keep fractional timestamps, filter duplicate IDs, sort newest first and stop when the cursor cannot advance. Retry failed requests in place. |
| Filters | Old results could arrive after a filter change. | Edit camera, label, zone and favorite filters before tapping Apply. A camera-specific history keeps that camera selected. New queries ignore stale responses. |
| Event cards | Numeric durations could display incorrectly and the layout varied with grid size. | Calculate duration in seconds so a 12-second event reads 0:12. Open the available snapshot if an event has no clip. Long press or tap the overflow menu for actions. Deletion requires confirmation. |

The iPhone menu groups destinations into three sections. Changing the main section replaces the current root screen. Opening a camera's history keeps a back path. Seven screens share a header, with larger controls, accessibility labels and loading states. Automatic, light and dark themes and the one-to-three-column setting already existed.

## Playback and sharing

- **Black picture with a moving clock.** The old player could start while the modal was still opening. On iPhone, VLC now receives the file after presentation and a positive width and height measurement. The iOS clip player no longer sits inside a pinch-zoom wrapper. Still images and the JPEG preview retain pinch zoom.
- **Stalled playback.** The app distinguishes download, preparation and startup. Downloads stop after 25 seconds without progress. The total limit is ten minutes for time-based recordings and three minutes for other downloads. Presentation, layout and VLC startup each have a 15-second guard. Close or retry after a failure.
- **Controls.** Play and pause icons track player state. Seeking while paused preserves the pause. Replay is available at the end.
- **File handling.** Playback and sharing use a common downloader with a temporary file per attempt. It checks HTTP status, media type, size and the first eight bytes of the MP4 or JPEG. This helps catch a login page masquerading as media. Sharing from the player reuses the downloaded file. The list offers cancellation and retry.

Playback still requires the whole clip to download. Header checks cannot guarantee codec support or correct decoding. [See the retry sequence](SCREENSHOTS.md).

## Connections, settings and support

- **Network.** API and login requests check HTTP status and use a 15-second request timeout. The original API could already renew sessions. Concurrent requests for the same Frigate server now share a login attempt. Downloads and live preview also support one retry after a 401 with Frigate authentication.
- **Setup.** Starting without a server opens Settings once. Settings and server forms keep Save and Cancel accessible with the keyboard open. Validation covers host, optional port from 1 to 65535, path and the credentials required by the chosen method. Refresh intervals accept a decimal point or comma.
- **System and storage.** Screens indicate loading and errors, validate responses and offer refresh. While active, System schedules another request 30 seconds after the previous one.
- **App diagnostics.** Filter up to 160 local entries by failure, clip, live view or connection. See which stream started, why the app switched modes, whether it reused a connection and how far playback progressed. Entries also cover HTTP status, memory warnings and JavaScript errors. Share the current filter or clear the full history after confirmation. Native crash reports remain separate.
- **Privacy.** The diagnostic log uses predefined codes and metrics. It excludes URLs, credentials, camera names, event IDs and media. Server logs are separate and may contain private data. iOS runs without Firebase or Crashlytics. Android manual report attributes exclude server profiles. Configured credentials persist through AsyncStorage. [Data handling](../PRIVACY-POLICY.md).
- **Languages.** English and Brazilian Portuguese cover the new live, recording and diagnostic controls. Some new labels fall back to English in the seven other languages.

## Less work in the background

| Operation | Change |
| --- | --- |
| Opening event history | Initial render count dropped from 30 to 4 items. Subsequent batches have a maximum of 4 and the window spans 5 viewports. The API still requests up to 100 events per page. |
| Camera thumbnails | Refreshes pause when the screen becomes inactive or the app leaves the foreground. Separate requests to measure the same image were removed. |
| Live video | Turn off dashboard preparation to limit data and battery use. In JPEG mode the live player requests one image at a time, scheduling the next request 250 ms after each load. |
| Photos and clips | Larger snapshots load on demand. The JavaScript signature check reads only the start of the video file. |
| Server logs | Fetch the selected service instead of querying Frigate, go2rtc and nginx together. The screen receives the full response from that service and displays up to the last 500 lines. |

The changes reduce repeated work. There are no comparative measurements of memory usage, battery life or launch speed yet.

## Compatibility and tests

The iOS app uses one UIKit scene and binds its window before starting React Native Navigation. This addresses the launch failure observed on the iOS 27.3 simulator. The project supplies an example bundle identifier, lockfiles, organized icons, a setup script and instructions for Xcode. It targets iOS 15 or newer and embeds JavaScript in Release builds.

The native Android project is unchanged. Shared React Native changes still need validation on Android. For 1.1, all 137 Jest tests and the TypeScript check passed. Release builds compiled for the simulator and a physical iPhone. Simulator checks used synthetic media to exercise RTSP, WebRTC, MSE, JPEG fallback, connection reuse and playback by time. PiP opened on a physical iPhone. [Validation details](../CHANGELOG.md#validation-for-11).

## Pull requests

Four independent proposals went to the original repository. The upstream maintainer decides which changes to merge and release.

- [#49 · Fix black iOS clips and synchronize controls](https://github.com/sp-engineering/frigate-viewer/pull/49)
- [#50 · Prevent repeated events and stale pages](https://github.com/sp-engineering/frigate-viewer/pull/50)
- [#51 · Adopt UIScene for iOS launch](https://github.com/sp-engineering/frigate-viewer/pull/51)
- [#52 · Pause hidden camera previews](https://github.com/sp-engineering/frigate-viewer/pull/52)

[Compare the source](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/compare/0aa7954f79c700c71a7399606030fce51df851b3...v1.1.0) · [Diagnostic guide](DIAGNOSTICS.md)
