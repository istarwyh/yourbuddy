---
description: "Local installation, plugin and automatic update verification for YourBuddy Electron on Apple Silicon."
---

# YourBuddy Electron implementation and local verification

English | [中文](local-validation.zh.md)

## Delivery scope

YourBuddy Desktop 0.5.2 uses DSH `dsh-v0.3.0-rc.1`. The Apple Silicon DMG bundles the [product plugins](../../user/product/plugins/index.md). The managed CLI resolves the same product packages as the Desktop Host. The `--dmg` build enables single-DMG updates. The earlier `--manual` build disables in-app updates.

## Default plugin checks

Use a fresh test profile with external networking blocked. Check the six [official bundles](../../../apps/desktop-yourbuddy/product/official-bundles.mjs) in the running Host and component diagnostics. Start a main conversation with a loopback model, open a side conversation and check that a new tab inherits the context. Disable the plugin, restart and use **Install and enable** to restore it without downloading or duplicating it.

On a copy of a 0.5.1 test profile, check that upgrading adds the defaults once and preserves existing choices. Disable one default, restart and verify it stays off. Test a task tree and history search using two distinct project directories. Only sessions from the calling directory may appear in the results. Record live microphone, cloud speech, model reports and macOS control tests separately from checks of their UI and permission prompts.

## Session storage checks

Run the installed app and bundled CLI in a temporary macOS home. Check that both use `YourBuddy/dsh-home` and that Electron keeps its native settings in `YourBuddy Desktop/electron-user-data`. Confirm that the Desktop profile uses `profiles/desktop` and leaves the Tauri `profiles/web` intact.

Separately, place a compatible Tauri test session with a local attachment in the shared directory and a different test session in `YourBuddy Desktop/dsh-home`. Open the original project in 0.5.2. Check that the Tauri conversation and attachment open, that the other session stays out of the list and that the 0.5.0 files remain unchanged.

## Single-DMG update acceptance

Follow the [local update test](../../../apps/desktop-yourbuddy/README.md) to build 0.5.1 and 0.5.2 with a disposable key pair and a loopback feed. Both test builds use the same source, so verify the directory change separately. The table lists acceptance criteria. See the [release archives](../../releases/README.md) for actual release checks.

| Check | Passing result |
|---|---|
| [Application upgrade](../../../apps/desktop-yourbuddy/smoke-auto-update.mjs) | Launch the 0.5.1 test build in a temporary home. The app checks automatically, downloads the 0.5.2 DMG once and stays on the prior version until quit. After normal quit, the bundle has the new version and a valid signature. The app stays closed. On reopening, the workbench acknowledges startup with the same test profile and branding and no duplicate download. |
| [Exchange and recovery](../../../apps/desktop-yourbuddy/update/swap.test.mjs) | Use test applications to check waiting for the parent process, retaining the previous bundle and restoring it after a failed first launch. Evaluate the [recovery limits](release-updates.md) separately. |
| [Release script](../../../apps/desktop-yourbuddy/update/release.test.mjs) | Check release note signing, draft verification and publication order offline. Verify live GitHub publication, anonymous download and receipt by a production client separately. |

## Local ZIP prototype results

| Check | Local result on 2026-12-13 |
|---|---|
| Build and runtime | macOS 15.6.1 arm64. The build emits a DMG, ZIP, blockmap and `stable-mac.yml`. Checks exercised deep application signature validation, disk image validation, bundled tools, offline CLI plugin install and remove, and Office document conversions. |
| Install and launch | The 0.1.3 DMG installed into a fresh profile. With a proxy rejecting external HTTP traffic, the app opened local help, switched between Coding and Content creation, started and paused Pomodoro, and reopened the workbench after a cold restart. A separate 0.1.2 run sent an actual Messages request to a loopback model service, and the persisted session reopened after restart. |
| Automatic updates | Both 0.1.0 → 0.1.1 and 0.1.1 → 0.1.2 downloaded in the background from a loopback feed and reached native installation handoff on normal quit. Squirrel rejected the cross-version ad-hoc signature. The app shut down cleanly and the prior bundle and test profile remained available. A second run interrupted the process after download. Relaunch used the cached ZIP, attempted installation before opening the workbench, and reopened the installed version after rejection. |
| Plugin ports | In 0.1.3, Media Desk uploaded a local asset, displayed a scheduled draft and reopened it after a cold restart. The component test also covers video ranges. The bundled Codex CLI 0.153.4 starts from the 0.1.3 app resources and responds to local app-server initialization. |
| Docs and code | Forty-four documentation checks and 37 focused profile checks passed. Another 78 coordinator, scheduler and Host task protection tests passed, covering background download, quit handoff, withdrawal and prepared updates across app restarts. |

These results apply only to the named prototypes. [Extension plan](extensions.md)

## 0.1.4 refinements

After a native handoff failure, the updater retires the failed candidate and resumes checking. The current process can discover a corrected release. The app records the source and target versions before handoff. After replacement, the first successful workspace mount acknowledges the update. Startup recovery identifies the prior version and offers a restart with third-party plugins disabled or installation of a corrected build. It preserves the current data directory for use with a compatible corrective release.

After browser authorization, the Host stores the grant and returns a local completion page with `yourbuddy-desktop://open`. Existing Electron profiles adopt the current release's bundled defaults while respecting disabled entries and user installations. Fresh profiles initialize from the current manifest.

Packaging uses upstream's eight desktop languages to trim Electron translation resources and reduce DMG and updater ZIP size. The first update after a DMG installation still needs the complete ZIP. The updater can use differential download when the matching ZIP is cached.

The local 0.1.4 DMG is 344.73 MiB and its updater ZIP is 455.39 MiB. They are 6.83 MiB and 9.30 MiB smaller than 0.1.3, respectively. Checks passed for the disk image, app signature, and the updater ZIP length and SHA-512.

A loopback update exercised Squirrel’s rejection of an ad-hoc signature. The previous app reopened the workbench and preserved its profile. The same process then discovered and downloaded the next candidate. Native replacement between two builds signed by the same Developer ID still needs verification.

The installed 0.1.4 DMG passed loopback authorization, sign-in persistence after restart, workspace mount confirmation after a simulated replacement, and Media Desk draft recovery after a cold restart. Focused suites passed 184 account, 119 update and recovery, and 44 profile tests.
