# Frigate Viewer Enhanced for iPhone changes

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
