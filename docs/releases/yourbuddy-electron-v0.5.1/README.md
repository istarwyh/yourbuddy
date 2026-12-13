# YourBuddy Desktop 0.5.1

English | [中文](README.zh.md)

## User release notes

Quit the Tauri app, start YourBuddy Desktop and open your original project folder. The desktop app and bundled `dsh` command now use `~/Library/Application Support/YourBuddy/dsh-home`. Compatible conversations and local attachments are available there. Add the folder as a workspace if the project is missing. Avoid editing a session in two versions at once.

**Sessions created in 0.5.0 disappear from the list.** Files in `YourBuddy Desktop/dsh-home`, including plugin settings, stay in place. There is no automatic merge. Keep a backup of both directories. Use [0.5.0](../yourbuddy-electron-v0.5.0/README.md) to access its sessions. Electron preferences and update state keep their existing location. [Data folders and recovery](../../user/product/troubleshooting.md)

When an update is ready and tasks have finished, quit with **⌘Q** and reopen. For a first install or a build without **Check for Updates**, drag the app from the [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.1) to Applications. Apple Silicon only. The app is ad-hoc signed and has no Apple notarization.

## Verification summary

These local checks ran on 2026-12-13 at 16:35–16:44 Asia/Shanghai on macOS 15.6.1 arm64. The release candidate uses [DSH 0.3.0-rc.1](https://github.com/deepseek-ai/deepseek-harness/commit/bb6cdc38265d7e445b9ae6e18ff025cc918a9b87) with the [YourBuddy patches](../../../apps/desktop-yourbuddy/patches). The [tagged source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.1.zip) includes this record in `docs/releases/yourbuddy-electron-v0.5.1/`. Private session data stays off the release page.

| Step | Status | Observation |
|---|---|---|
| 1. Install the DMG and run the [packaged smoke test](../../../apps/desktop-yourbuddy/smoke-install.mjs) | passed | Verified the image, application ID, version and signature. The GUI and headless CLI created profiles in the shared home. Electron kept its separate preferences. |
| 2. Open compatible history from an isolated local copy | passed | The packaged UI displayed an existing conversation and its messages. The DSH reader opened compatible logs across three generations. The DSH attachment store read all referenced local images and matched their digests. No ordinary file attachments were present. |
| 3. Open an incompatible v3 log | failed | DSH rejected the turn sequence during conversion. The source log remains intact. A shared folder does not make every generation readable. |
| 4. Launch the installed app after backing up both homes | passed | The running app opened the original home. Session files, attachments and the separate 0.5.0 home matched their backups byte for byte. |
| 5. Exercise signed-in and signed-out profiles | passed | The loopback sign-in test initially waited on the Account page. Selecting General explicitly fixed the test. Checked settings, workbench, bundled plugins, Media Desk and cold restart with external requests blocked. |
| 6. Check the signed update and simulate the first launch | passed | The production feed reader accepted the offer from 0.5.0 and ignored it from 0.5.1 and 0.5.2. The workspace acknowledged the simulated replacement. |

This pre-publication record excludes the public download, real account and model calls, and exhaustive plugin or attachment coverage. See [local checks](../../tech/202612/local-validation.md) and [third-party notices](../../../YOURBUDDY_NOTICES.md).

`yourbuddy-desktop-0.5.1-mac-arm64.dmg` · 463,403,170 bytes · SHA-256 `5d8bc05982ffeec982c0a2cf6ef382d1fbbee18c8d7e02c3b6317835d9af8860`
