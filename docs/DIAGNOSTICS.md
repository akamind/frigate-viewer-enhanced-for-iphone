# Troubleshoot a clip

[Português](../DIAGNOSTICO.md) · [Privacy](../PRIVACY-POLICY.md)

1. Open a camera and play an event. If it fails, tap **Try again** once.
2. Close the player and go back to Cameras. Open **☰ → App diagnostics → Clips**. Entries are shown newest first.
3. Check **Connection** for requests and sign-in attempts or **Failures** for problems elsewhere. The share action exports just the current filter in chronological order. The trash action clears all entries after confirmation.

| Entry | What to check |
| --- | --- |
| `cameras.tap.events`, `events.loaded` | The tap reached the app and the event list received a first page. |
| `clip.download.start`, `clip.http` | Check the status. A 401 or 403 can point to access or session issues. A 404 can mean the recording is no longer available. A 5xx response can come from the server or proxy. |
| `clip.download.timeout` | No progress for 25 seconds or a total download time of three minutes. |
| `clip.invalid` | The data failed a size or MP4 header check. A proxy may have returned a login page. |
| `clip.download.complete` | File checks passed. The file may still have decoding problems. |
| `clip.presented`, `clip.layout` | The player screen appeared and the native video surface was measured. |
| `clip.modal.timeout`, `clip.layout.timeout` | A presentation or layout step took longer than 15 seconds after download. |
| `clip.vlc.started`, `clip.vlc.error`, `clip.vlc.timeout` | VLC reported playback, reported an error or failed to signal startup in 15 seconds. Check the actual picture as well as the clock. |
| `app.memory.warning`, `app.javascript.*` | The OS signaled memory pressure or the app observed a global JavaScript error. Native crash reports are separate. |

The app keeps at most 160 recent records in its cache. Writes are batched, so an abrupt shutdown can lose recent entries. The OS can clear the cache. Server logs come from your own server and can contain private details. Review anything you share.
