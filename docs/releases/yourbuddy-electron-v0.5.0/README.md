# YourBuddy Desktop 0.5.0

English | [中文](README.zh.md)

- Release identifier `yourbuddy-electron-v0.5.0`
- Product channel YourBuddy Desktop for Apple Silicon
- Build source [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub Release and DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## User release notes

YourBuddy Desktop begins a new Electron release line based on DeepSeek Harness Desktop. One DMG contains the DSH runtime, the workbench, Coding and Content creation presets, Pomodoro, Media Desk and the Codex subagent. The sidebar help includes local setup instructions.

On an Apple Silicon Mac, open the DMG and drag **YourBuddy Desktop.app** to **Applications**. First launch creates a fresh profile in a separate data directory. You can use local workspace features before connecting an online model account. This edition uses ad-hoc signing and has no Apple notarization. macOS may block first launch of the downloaded app. [Apple guidance on opening apps safely](https://support.apple.com/102445)

Install future releases manually by downloading the new DMG and replacing **YourBuddy Desktop.app**. Version 0.5.0 has no in-app updater. [Previous YourBuddy 0.4.19 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

Media Desk supports local assets, drafts and scheduling. The separate Codex Auth main provider and the previous Oil Creator publishing integrations are outside the bundled set.

## Verification summary

| Scenario | Status | Build under test | Evidence |
|---|---|---|---|
| DMG image and bundle | passed | 0.5.0, macOS 15.6.1 arm64 | `hdiutil verify` accepted the image. The app installed from the DMG passed deep strict code-signature verification with the expected bundle ID and version. |
| Local installation and cold restart | passed | 0.5.0, macOS 15.6.1 arm64 | Opened the installed app with its standard profile and external proxy requests denied. Checked bundled Help, both presets, the Pomodoro panel and the absence of in-app update controls. Reopened the workbench after quitting. |
| Drafts and account callback | passed on prototype | 0.1.4, macOS 15.6.1 arm64 | Media Desk reopened a local draft after restart. A synthetic loopback account persisted through restart. |
| Signed replacement and real provider sign-in | outside release verification | 0.5.0 | This release ships with manual installation and upgrades. |

The 0.5.0 DMG is 361,479,256 bytes. SHA-256 `eab26033e73af0ab237d42d8f10dbaba79e203995c3318a05f0e316c05ddd0ab`. The local runs took place on 2026-12-13 in Asia/Shanghai. [Prototype verification and scope](../../tech/202612/local-validation.md)
