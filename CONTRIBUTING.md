# Contributing

Please use the [issue tracker](https://github.com/akamind/frigate-viewer-enhanced-for-iphone/issues) for problems with Frigate Viewer Enhanced for iPhone. Include the installed version or commit, OS and Frigate versions, steps to reproduce, expected behavior and what happened. For playback issues, mention the last relevant [diagnostic code](docs/DIAGNOSTICS.md).

Keep account data, addresses, credentials, camera images and signing files private. Reproduce issues with synthetic events and clips when possible.

## Changes

1. Create a branch from this fork's default branch and keep each pull request focused on one behavior.
2. Follow the [setup guide](docs/BUILD.md). Include a regression test for behavior changes.
3. Run `npm test -- --runInBand --watchman=false`, `./node_modules/.bin/tsc --noEmit` and `git diff --check`.
4. Review the staged diff for signing changes and local paths. Describe the devices or simulators tested and any remaining limits.

The original project is [SP engineering's Viewer for Frigate](https://github.com/sp-engineering/frigate-viewer). Keep the original credits and [GPL-3.0 license](LICENSE) with your changes.
