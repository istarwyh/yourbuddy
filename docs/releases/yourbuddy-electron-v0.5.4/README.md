# YourBuddy Desktop 0.5.4

English | [中文](README.zh.md)

## User notes

Ask the agent to open a page. YourBuddy first tries [Ego Lite](https://lite.ego.app/) on your Mac and opens the page in a task space. Follow the agent in the browser window and check the signed-in account before continuing.

If Ego Lite is missing, choose **Install Ego Lite** to download it into `~/Applications` and complete setup, or **Use Chrome**. If you decline, the prompt times out, setup is incomplete or installation fails, YourBuddy tries an installed Chrome or compatible browser with a separate profile. Reopen YourBuddy after finishing setup to try Ego Lite again. [Browser selection and overrides](../../user/product/plugins/ego-browser.md)

To upgrade from 0.5.3, wait for the update and your active tasks to finish, quit with **⌘Q** and reopen YourBuddy. For a first installation, drag the app from the [DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.4) into Applications. Apple Silicon only. Ad-hoc signed without Apple notarization.

## Verification

Local tests on macOS 27.3 arm64 started on 2026-12-27 at 13:55 (Asia/Shanghai). The candidate combines [YourBuddy](https://github.com/istarwyh/yourbuddy/commit/d75b0475039bbac1b46e3a3d5f1d9e34625bf328) and [DSH 0.3.0-rc.5](https://github.com/deepseek-ai/deepseek-harness/commit/42235f1263a2e7bd2e07617d27f498dcbb77a261). Two isolated Desktop profiles used the packaged Host tools to navigate to a local page, take a snapshot, click an observed button, read the changed snapshot and check the runtime path.

| Scenario | Status | Observed result |
|---|---|---|
| Reuse a running Ego Lite | passed | A temporary CLI entry forwarded to the Mac's existing 0.6.5.39 helper. The Host used the packaged bridge. The native CLI read the unique click result from the same task space. The browser stayed open, with no new Chrome profile. |
| Fall back before navigation | passed | A test CLI exited with code 74. The Host selected its bundled launcher and completed the same operation in real Google Chrome. The temporary profile was isolated and the test browser closed. |
| Offer and stage Ego Lite | passed | Checked the [English](screenshots/en-dialog.png) and [Chinese](screenshots/zh-dialog.png) dialogs with a test title and shorter timeout. Downloaded the official arm64 DMG and staged 0.6.6.28 in a disposable directory without launching it. After addressing a busy mount point, the repeat run detached and cleaned up successfully. |
| Selection and lifecycle | passed | [Installer](../../../apps/desktop-yourbuddy/product/ego-lite-install.test.mjs) and [runtime](../../../apps/desktop-yourbuddy/product/ego-lite.test.mjs) tests passed 12/12, including concurrent setup, explicit settings, the previous local adapter and cancellation. |
| Local adapter migration | passed | The first build still referenced the missing local script. After resolving profile settings and macOS path aliases, the packaged Host used its own bridge with the old settings and no local script. |
| Install and restart | passed | The [DMG smoke test](../../../apps/desktop-yourbuddy/smoke-install.mjs) confirmed a simulated 0.5.3 upgrade, loopback login, six defaults, the browser settings save and a saved draft after a cold start. |
| Read the signed update | passed | The production reader offered 0.5.4 to 0.5.2 and 0.5.3, and ignored it on 0.5.4 and 0.5.5. |

[Agent Browser preview notice](screenshots/native-window.png) · [Test commands and results](checks.txt)

## Source and publication

The [Ego Browser source bundle](yourbuddy-0.5.4-ego-browser-0.18.0-source.tar.gz) includes the plugin, Desktop changes, licenses and build instructions. All 272 checksums passed. Offline packing and rebuilding from TypeScript produced byte-identical copies of the plugin in the release build. [Third-party notices](../../../YOURBUDDY_NOTICES.md)

The [tag source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.4.zip) contains this archive. At tagging, publication, public download and the deployed website still require separate checks.

First-run setup after a new install remains unverified. No fresh user completed account setup, imported credentials or made paid model calls. A simulated upgrade acknowledgement does not exercise a live device update. Intel Macs, Windows and Linux were outside this release.

`yourbuddy-desktop-0.5.4-mac-arm64.dmg` · 465,022,119 bytes · SHA-256 `d3713099d7d2acc8a75a3476b58f5880b17b401bfe4675866cefd315d286fd3f`
