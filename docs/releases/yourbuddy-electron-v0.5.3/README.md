# YourBuddy Desktop 0.5.3

English | [中文](README.zh.md)

## User notes

Open [Agent Browser](../../user/product/plugins/ego-browser.md) in Settings and select Chrome, Chromium, Brave or Edge on your Mac. Set an idle timeout in **Performance & recycling**. Ask the agent to open a public page, follow the actions in the sidebar and take over when needed.

Ego Browser moves from 0.8.5 to 0.18.0. Desktop includes the matching Ego Lite runtime, preview worker and extension. Install the browser separately. Better Sidebar, Context, Marketplace, Harbor and Design are also updated. If you previously turned off Computer Use, the upgrade keeps it off.

When upgrading from 0.5.2, wait for the update to be ready and tasks to finish, quit with **⌘Q**, then reopen the app. For a first install or if **Check for Updates** is missing, download the DMG from the [release page](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.3) and drag the app to Applications. Apple Silicon only. The app is ad-hoc signed and has no Apple notarization. A direct upgrade from 0.5.0 keeps [sessions in its separate folder](../yourbuddy-electron-v0.5.1/README.md) without merging them.

## Verification summary

Checks started at 2026-12-26 23:23 (Asia/Shanghai) on macOS 27.3 arm64. Local checks used isolated directories, synthetic data and mock services. The 0.5.3 candidate combines [YourBuddy code](https://github.com/istarwyh/yourbuddy/commit/eead83ab35e459024ee62e3df0d7c48f98b16320) with [DSH 0.3.0-rc.5](https://github.com/deepseek-ai/deepseek-harness/commit/42235f1263a2e7bd2e07617d27f498dcbb77a261). Electron uses the upstream Node.js 24.22.3, pnpm 11.28.5 and Python 3.12.14.

| Action and expected outcome | Status | Observed result |
|---|---|---|
| 1. Click a button in temporary Chrome and inspect the page snapshot | passed | The same plugin runtime running separately saw the button change from Press to 42 and closed the browser. |
| 2. [Install the DMG](../../../apps/desktop-yourbuddy/smoke-install.mjs) and check startup and restart | passed | A simulated 0.5.2 handoff received a successful boot acknowledgement. Checked app identity, signature, six defaults, workbench and terminal. A Media Desk draft reopened after a cold start. |
| 3. [Save browser settings](../../../apps/desktop-yourbuddy/product/extensions-smoke.mjs) and check the Host response | passed | Opened Agent Browser from the sidebar and set the idle timeout to seven minutes. The save endpoint returned 7. [Settings screenshot](screenshots/agent-browser.png) |
| 4. Keep Computer Use off after migrating a disabled profile | passed | The packaged app migrated a simulated 0.5.2 profile. Its Host still reported `ui-cua.enabled=false` after another cold start. |
| 5. Check the signature and version selection with the [update reader](../../../apps/desktop-yourbuddy/patches/99b-dmg-updater.patch) | passed | Versions 0.5.1 and 0.5.2 accepted the update. Versions 0.5.3 and 0.5.4 ignored it. |
| 6. [Run concurrent browser tools](../../../apps/desktop-tauri/scripts/ego-browser-tool-session.test.mjs) and change tool profiles | passed | Both raw tools waited until the previous session released the browser. A simulated browser failure cleared the current session. Switching profiles removed the previous agent-specific tools. |
| 7. Save Lite, Auto and Full in Sessions & tools | passed | All three saves returned HTTP 200. In the same Desktop Host process the browser tool count changed from 38 to 20, then 8, then 38. The names matched each profile. |

## Source and delivery scope

The [Ego Browser source archive](yourbuddy-0.5.3-ego-browser-0.18.0-source.tar.gz) includes the upstream source, modifications, licenses and build instructions. All 268 checksums matched. The rebuilt package was byte-identical to the plugin used to build this DMG. The plugin uses GPL-3.0-only and the embedded Ego Lite runtime retains MIT. See [third-party notices](../../../YOURBUDDY_NOTICES.md).

The [tag source ZIP](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.3.zip) includes this record in `docs/releases/yourbuddy-electron-v0.5.3/`.

## Post-publication verification

GitHub Latest points to 0.5.3. The anonymously downloaded [public DMG](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.3/yourbuddy-desktop-0.5.3-mac-arm64.dmg) matched the tested file byte for byte and passed disk image verification. The update reader accepted the public signature with the same version selection as step 5. The notes, screenshot and plugin source bundle in the public source ZIP matched the [tagged commit](https://github.com/istarwyh/yourbuddy/commit/485cfb382be167cd17321e47352e6472619bf039).

The [website deployment](https://github.com/istarwyh/yourbuddy/actions/runs/51968709871) completed. Verified the [Chinese](https://istarwyh.github.io/yourbuddy/plugins/ego-browser/) and [English](https://istarwyh.github.io/yourbuddy/en/plugins/ego-browser/) browser guides, download pages and release status pages.

Testing excluded live account imports, paid model calls, system permission grants and personal app control. Intel Macs, Windows and Linux were not verified.

`yourbuddy-desktop-0.5.3-mac-arm64.dmg` · 464,711,879 bytes · SHA-256 `63bd73de425660ce6f8ee393dc4059dd3473dda06bb7791910b606985276110e`
