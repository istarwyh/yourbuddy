---
description: "Local installation, plugin and automatic update verification for YourBuddy Electron on Apple Silicon."
---

# YourBuddy Electron implementation and local verification

English | [中文](local-validation.zh.md)

## Delivery scope

YourBuddy builds an Apple Silicon DMG and the corresponding update ZIP from the pinned DSH `dsh-v0.3.0-rc.1` source. The product initializes a separate profile and loads the official Desktop, the YourBuddy workbench and the Codex subagent in order. The workbench bundle includes the Coding and Content creation presets, Pomodoro and Media Desk. The app uses the YourBuddy identity in native packaging. Registration of an external command remains a separate task. [Build commands](../../../apps/desktop-yourbuddy/README.md)

GitHub Actions checks official DSH releases daily and reports eligible stable and prerelease tags with their commits. The production build entry uses a separate HTTPS feed and the upstream Developer ID signing and notarization steps. Candidate PR creation, artifact publication and gradual rollout remain to be connected. [Update design](release-updates.md)

## Local results

| Check | Local result on 2026-12-13 |
|---|---|
| Build and runtime | macOS 15.6.1 arm64. The build emits a DMG, ZIP, blockmap and `stable-mac.yml`. Checks exercised deep application signature validation, disk image validation, bundled tools, offline CLI plugin install and remove, and Office document conversions. |
| Install and launch | The 0.1.3 DMG installed into a fresh profile. With a proxy rejecting external HTTP traffic, the app opened local help, switched between Coding and Content creation, started and paused Pomodoro, and reopened the workbench after a cold restart. A separate 0.1.2 run sent an actual Messages request to a loopback model service, and the persisted session reopened after restart. |
| Automatic updates | Both 0.1.0 → 0.1.1 and 0.1.1 → 0.1.2 downloaded in the background from a loopback feed and reached native installation handoff on normal quit. Squirrel rejected the cross-version ad-hoc signature. The app shut down cleanly and the prior bundle and test profile remained available. A second run interrupted the process after download. Relaunch used the cached ZIP, attempted installation before opening the workbench, and reopened the installed version after rejection. |
| Plugin ports | In 0.1.3, Media Desk uploaded a local asset, displayed a scheduled draft and reopened it after a cold restart. The component test also covers video ranges. The bundled Codex CLI 0.153.4 starts from the 0.1.3 app resources and responds to local app-server initialization. |
| Docs and code | Forty-four documentation checks and 37 focused profile checks passed. Another 78 coordinator, scheduler and Host task protection tests passed, covering background download, quit handoff, withdrawal and prepared updates across app restarts. |

Replacement between releases signed by the same Developer ID and remote model requests still need qualification. This installer leaves the Oil Creator publishing integration, Codex Auth main provider, Context plugins, community marketplace and Harbor for later ports. Bundling YourBuddy Design depends on licensing or a redistributable replacement. [Launch extensions](extensions.md)

## 0.1.4 refinements

After a native handoff failure, the updater retires the failed candidate and resumes checking. The current process can discover a corrected release. The app records the source and target versions before handoff. After replacement, the first successful workspace mount acknowledges the update. Startup recovery identifies the prior version and offers a restart with third-party plugins disabled or installation of a corrected build. It preserves the current data directory for use with a compatible corrective release.

After browser authorization, the Host stores the grant and returns a local completion page with `yourbuddy-desktop://open`. Existing Electron profiles adopt the current release's bundled defaults while respecting disabled entries and user installations. Fresh profiles initialize from the current manifest.

Packaging uses upstream's eight desktop languages to trim Electron translation resources and reduce DMG and updater ZIP size. The first update after a DMG installation still needs the complete ZIP. The updater can use differential download when the matching ZIP is cached.

The local 0.1.4 DMG is 344.73 MiB and its updater ZIP is 455.39 MiB. They are 6.83 MiB and 9.30 MiB smaller than 0.1.3, respectively. Checks passed for the disk image, app signature, and the updater ZIP length and SHA-512.

A loopback update exercised Squirrel’s rejection of an ad-hoc signature. The previous app reopened the workbench and preserved its profile. The same process then discovered and downloaded the next candidate. Native replacement between two builds signed by the same Developer ID still needs verification.

The installed 0.1.4 DMG passed loopback authorization, sign-in persistence after restart, workspace mount confirmation after a simulated replacement, and Media Desk draft recovery after a cold restart. Focused suites passed 184 account, 119 update and recovery, and 44 profile tests.
