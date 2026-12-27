# Data handling in Frigate Viewer Enhanced for iPhone

This note covers the public source of this independent fork as of December 27, 2026. See the [original project's policy](https://github.com/sp-engineering/frigate-viewer/blob/0aa7954f79c700c71a7399606030fce51df851b3/PRIVACY-POLICY.md) for its own description.

## Server access and files

The viewer connects directly to the server address you configure. The [settings store](store/store.ts) persists your server profiles, including credentials you enter, on the device through AsyncStorage. This code does not use the iOS Keychain for those settings. Treat device data, backups and debug exports as private.

The app downloads images and clips to display them. Playback and sharing can create temporary files in the app cache. Interrupting the app can leave cached files behind. If you share a recording or snapshot, the recipient you select gets that media.

## Live view and recordings

Opening a recording by time sends the selected camera and timestamps to Frigate. Longer searches use separate clip requests as you select time slots. The viewer does not change recording or retention settings.

The iPhone dashboard prepares live connections for up to two visible cameras by default. You can disable **Prepare video on the dashboard** per server. Camera streams can use a different name from the camera when mapped by Frigate. MSE sends and receives messages, including video and available audio, over the configured server’s live WebSocket. The dashboard is muted.

Automatic live view can also connect to the configured RTSP host or to a local Frigate host on TCP port 8554 by default. The RTSP path includes the camera name. This connection is unencrypted and does not forward the Frigate API login. Use a trusted network or VPN. WebRTC uses the Frigate signaling WebSocket and negotiates a media connection with go2rtc. The bundled WebRTC page has no external scripts or app-configured STUN servers.

When you explicitly start Picture in Picture, the app requests updated JPEGs from Frigate while the floating view plays, including in the background. Pause or close PiP to stop those updates. The floating preview has no audio.

## Diagnostics

The [local diagnostic history](helpers/diagnostics.ts) keeps up to 160 entries. It accepts predefined event codes, severity, timestamps and selected numeric measurements such as HTTP status, elapsed time and byte counts. An export also identifies the operating system and version. This log excludes raw errors, response bodies, credentials, URLs, camera names, event IDs and media.

Use **App diagnostics** to view, share or clear the history. The app saves the history in its cache and does not automatically upload it. Review the export before sharing. The separate **Logs** screen displays server-provided content which can contain identifying information.

## Platform differences

The iOS build disables Firebase Crashlytics and hides the remote report controls. The Android source retains the upstream Firebase integration. An Android build configured with Firebase may send crash reports when enabled. Manual problem reports can include user-entered text and app preferences. Keep sensitive information out of those fields.

External links, share destinations and your configured server have their own data practices. Keep account details, camera images, server logs and signing material out of public issues.
