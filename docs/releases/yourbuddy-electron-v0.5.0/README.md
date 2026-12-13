# YourBuddy Desktop 0.5.0

English | [中文](README.zh.md)

- Release identifier `yourbuddy-electron-v0.5.0`
- Product channel YourBuddy Desktop for Apple Silicon
- Build source [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub Release and DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## User release notes

The refreshed 0.5.0 DMG includes the [bundled plugins](../../user/product/plugins/index.md) and the Harbor Python runtime. If you installed the first 0.5.0 build, quit the app and replace it from this DMG. Open Settings to find GPT Auth and Plugin Marketplace.

On an Apple Silicon Mac, open the DMG and drag **YourBuddy Desktop.app** to **Applications**. First launch creates a fresh profile in a separate data directory. You can use local workspace features before connecting an online model account. This edition uses ad-hoc signing and has no Apple notarization. macOS may block first launch of the downloaded app. [Apple guidance on opening apps safely](https://support.apple.com/102445)

Install future releases manually by downloading the new DMG and replacing **YourBuddy Desktop.app**. Version 0.5.0 has no in-app updater. [Previous YourBuddy 0.4.19 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

Find Library, Artifacts, Media Desk and Context Insights in the sidebar. Context Doctor sits by the message input. Open the right sidebar for files, Git and Agent Browser. The bottom panel hosts terminals. Under General, customize the workbench, review permissions, configure the proxy and manage the bundled `dsh` command. New sessions keep DSH’s workspace-write default.

## Verification summary

| Scenario | Status | Build under test | Evidence |
|---|---|---|---|
| DMG image and bundle | passed | 0.5.0, macOS 15.6.1 arm64 | `hdiutil verify` accepted the image. The app installed from the DMG passed deep strict code-signature verification with the expected bundle ID and version. |
| Desktop and cold restart | passed | 0.5.0, macOS 15.6.1 arm64 | Tested the default profile and an isolated new profile. Verified Help, both presets, Pomodoro, file access, desktop settings, restored branding and the absence of in-app update controls. |
| Bundled extensions | passed | 0.5.0, macOS arm64 | Read the Codex catalog and local status, opened the marketplace and both context tools, saved a Library script, started an unsent Design draft and reopened a scheduled Media Desk draft. Ego Browser navigated to a local page. The signature remained valid after running the CLI and Harbor commands. |
| External dependencies | outside release verification | 0.5.0 | No live account login, model request, publishing, Docker evaluation, OS notification delivery or signed automatic replacement. Ego Browser requires local Chromium. See [third-party notices](../../../YOURBUDDY_NOTICES.md) for Design licensing. |

The 2026-12-13 (Asia/Shanghai) replacement `yourbuddy-desktop-0.5.0-mac-arm64.dmg` is 463,310,133 bytes. SHA-256 `f9d9bfab5a764e021d77a0e3661dd0150913ad7d87e27669a0da7f821be6a912`. [Build commit](https://github.com/istarwyh/yourbuddy/commit/f6d2fec89936dfd9562444c8c2e47423fe08170c). The original tag still points to the first build. [Prototype verification and scope](../../tech/202612/local-validation.md)
