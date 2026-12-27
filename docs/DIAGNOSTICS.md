# Troubleshoot playback and live view

[Português](../DIAGNOSTICO.md) · [Privacy](../PRIVACY-POLICY.md)

1. Swipe right on a camera and play an event. If it fails, tap **Try again** once.
2. Close the player and go back to Cameras. Open **☰ → App diagnostics → Clips**. Entries are shown newest first.
3. Use **Live** to inspect connection changes and PiP. Check **Connection** for requests and sign-in attempts or **Failures** for problems elsewhere. The share action exports just the current filter in chronological order. The trash action clears all entries after confirmation.

| Entry | What to check |
| --- | --- |
| `cameras.tap.events`, `events.loaded` | The tap reached the app and the event list received a first page. |
| `recording.latest`, `recording.no_archive` | The camera index returned a recent recording or no available segments. |
| `recording.segments`, `recording.check_failed` | Check the segment count for the selected period. A failed lookup still allows direct playback. |
| `live.mse.retry` | One retry after an error between negotiation and the first MSE frame. |
| `recording.open`, `recording.empty` | A time-based request was made. A 400 or 404 appears as an empty interval. Check the time, retention and camera path. |
| `live.mse.prepare`, `live.mse.reused` | The dashboard began preparing a stream, or the player took over an existing stream. RTSP and WebRTC have corresponding codes. |
| `live.mse.socket`, `live.mse.negotiated` | Frigate accepted the WebSocket, then returned the media format. For WebRTC, the second code indicates an answer. A timeout after negotiation can mean the media never arrived. |
| `live.rtsp.ready`, `live.webrtc.ready`, `live.mse.ready`, `live.ready` | The first RTSP, WebRTC, MSE or JPEG picture arrived. |
| `live.fallback` | Look at the preceding failure and the connection tried next. Verify the go2rtc name and [live settings](1.1.md#english). |
| `live.pip.started`, `live.pip.stopped` | iOS reported a change to the floating window. |
| `live.pip.unsupported`, `live.pip.error` | iOS reported no PiP support or the preview failed. Check for a status code and test JPEG in Live. |
| `clip.download.start`, `clip.http` | Check the status. A 401 or 403 can point to access or session issues. A 404 can mean the recording is no longer available. A 5xx response can come from the server or proxy. |
| `clip.download.timeout` | No progress for 25 seconds or a total of 10 minutes for time ranges and 3 minutes for other downloads. |
| `clip.invalid` | The data failed a size or MP4 header check. A proxy may have returned a login page. |
| `clip.download.complete` | File checks passed. The file may still have decoding problems. |
| `clip.presented`, `clip.layout` | The player screen appeared and the native video surface was measured. |
| `clip.modal.timeout`, `clip.layout.timeout` | A presentation or layout step took longer than 15 seconds after download. |
| `clip.vlc.started`, `clip.vlc.error`, `clip.vlc.timeout` | VLC reported playback, reported an error or failed to signal startup in 15 seconds. Check the actual picture as well as the clock. |
| `app.memory.warning`, `app.javascript.*` | The OS signaled memory pressure or the app observed a global JavaScript error. Native crash reports are separate. |

The app keeps at most 160 recent records in its cache. Writes are batched, so an abrupt shutdown can lose recent entries. The OS can clear the cache. Server logs come from your own server and can contain private details. Review anything you share.
