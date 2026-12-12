# YourBuddy Desktop 0.5.0

English | [中文](README.zh.md)

- Release identifier `yourbuddy-electron-v0.5.0`
- Product channel YourBuddy Desktop for Apple Silicon
- Archive state Draft
- Build source [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)

## User release notes

YourBuddy Desktop starts a new Electron release line. Install the complete DMG on an Apple Silicon Mac to get the workbench, Coding and Content creation presets, Pomodoro, Media Desk and the Codex subagent. The installer includes the DSH runtime and the selected plugins. Open the sidebar help to find local setup instructions.

The first launch creates a fresh profile. This edition uses its own data directories and update feed. After installation, a qualified update downloads in the background and can install at a safe quit or on the next launch. Local work remains available before connecting an online model account.

The local test package exercised macOS 15.6.1 on Apple Silicon. In this edition, Media Desk supports local assets, drafts and scheduling. The separate Codex Auth main provider and the existing Oil Creator publication integrations are outside the bundled set.

## Verification summary

| Scenario | Status | Build under test | Evidence |
|---|---|---|---|
| Clean installation and included plugins | passed | Local 0.1.4, macOS 15.6.1 arm64 | Installed from the DMG, switched presets, started and paused Pomodoro and reopened a Media Desk draft after a cold restart. |
| Sign-in and workbench readiness | passed | Local 0.1.4 with a synthetic loopback account | Authorization returned to YourBuddy. The account persisted through restart and the workbench acknowledged a simulated replacement. |
| Update failure recovery | passed | Local 0.1.4 and synthetic update targets on the loopback feed | Squirrel rejected the ad-hoc signature. The app reopened the workbench and found the next candidate in the same process. |
| Notarized installer and signed update replacement | not verified | Public 0.5.0 candidate pending | Requires Developer ID signing, notarization, a clean installation and signed replacement acceptance. |

The local runs took place on 2026-12-13 in Asia/Shanghai. Their synthetic account, model and update fixtures exercised application behavior locally. The built test version and evidence scope are recorded with the implementation. [Local verification](../../tech/202612/local-validation.md)

## Delivery status

The public 0.5.0 build and verification archive are pending. The candidate job needs a Developer ID identity and Apple notarization credentials. The public download and updater feed still need deployed asset checks, and the product download guide needs to be synchronized before this edition becomes the latest release.

Real online provider sign-in, successful native replacement between two releases signed by the same Developer ID, and the remaining plugin ports stay outside local verification.
