# YourBuddy Desktop 0.5.0

English | [中文](README.zh.md)

- Release identifier `yourbuddy-electron-v0.5.0`
- Product channel YourBuddy Desktop for Apple Silicon
- Build source [DeepSeek Harness `dsh-v0.3.0-rc.1`](https://github.com/deepseek-ai/deepseek-harness/releases/tag/dsh-v0.3.0-rc.1)
- [GitHub Release and DMG](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.0)

## User release notes

The refreshed 0.5.0 DMG includes the [bundled plugins](../../user/product/plugins/index.md) and the Harbor Python runtime. If you installed an earlier 0.5.0 build, quit the app and replace it from this DMG. Open Settings to find GPT Auth and Plugin Marketplace.

On an Apple Silicon Mac, open the DMG and drag **YourBuddy Desktop.app** to **Applications**. First launch creates a fresh profile in a separate data directory. You can use local workspace features before connecting an online model account. This edition uses ad-hoc signing and has no Apple notarization. macOS may block first launch of the downloaded app. [Apple guidance on opening apps safely](https://support.apple.com/102445)

Install future releases manually by downloading the new DMG and replacing **YourBuddy Desktop.app**. Version 0.5.0 has no in-app updater. [Previous YourBuddy 0.4.19 release](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-v0.4.19)

Find Library, Artifacts, Media Desk and Context Insights in the sidebar. Context Doctor sits by the message input. Files, Git, terminals, Agent Browser and Library open in the center with chat on the right on wide screens. Drag the divider or use **Collapse workbench** or **⌥⌘B** for full-width chat. Reopen to continue editing. The macOS menu bar can restore a window, set close preferences, restart or quit. Under General, customize the workbench, review permissions, configure the proxy and manage the bundled `dsh` command. New sessions keep DSH’s workspace-write default.

## Verification summary

| Scenario | Status | Build under test | Evidence |
|---|---|---|---|
| DMG image and bundle | passed | 0.5.0, macOS 15.6.1 arm64 | `hdiutil verify` accepted the image. The app installed from the DMG passed deep strict code-signature verification with the expected bundle ID and version. |
| Desktop and cold restart | passed | 0.5.0, macOS 15.6.1 arm64 | Tested the default profile and an isolated new profile. Verified Help, both presets, Pomodoro, file access, desktop settings, restored branding and the absence of in-app update controls. |
| Workbench and Better Sidebar | passed | 0.5.0, macOS arm64 | Resized the panes, saved a file, inspected a Git diff and read a file written by the terminal. Checked fullscreen, zero-width collapse, restored tabs and draft, and collapse across new sessions. All 171 focused layout and sidebar tests passed. |
| Document preview | passed | 0.5.0, macOS arm64 | Opened the 0.4.19 PDF, DOCX, PPTX and XLSX fixtures in place without a download. Font substitution can affect layout. Spreadsheet previews use cached values. |
| Codex Auth and subagent | local test | 0.5.0, macOS arm64 | Fixed hidden device codes, image limits and image classification. Used a simulated login command and local model responses with the bundled subagent process. Checked search, a follow-up after image generation, the image list and task completion message. |
| Ego Browser | passed | 0.5.0, macOS arm64 | Fixed saving preferences. Changed and read back the timeout, checked the worker and visited a local page using the browser tool. |
| Context Doctor and Context Insights | passed | 0.5.0, macOS arm64 | Checked AGENTS.md bytes and token count, session totals and skill listing. |
| Plugin Marketplace | local test | 0.5.0, macOS arm64 | Fixed missing bundled versions. Refreshed inventory on the new build. An isolated 0.5.0 profile with a local registry also exercised install, upgrade, removal and plugin behavior after each restart. |
| Oil Creator and Library | passed | 0.5.0, macOS arm64 | Library opens in the workbench. Fixed lost edits when switching drafts quickly. Reopened a script and checked video and subtitles. |
| Design and Artifacts | passed | 0.5.0, macOS arm64 | Checked an unsent draft, edited the canvas and verified the saved contents and HTML preview. |
| Media Desk | passed | 0.5.0, macOS arm64 | Edited content with an image, scheduled it, exported it and reopened the draft after a cold restart. |
| Harbor Evolution | passed | 0.5.0, macOS arm64 | Changed projects, read the dashboard and skill registration, then created and verified a snapshot with the bundled Python command. |
| Menu bar and components | local test | 0.5.0, macOS arm64 | Checked English and Chinese menus, hide and restore, saved close preferences, component status and Pomodoro starts. Intercepted quit and restart requests. |
| External dependencies | outside release verification | 0.5.0 | No live account login, model request, publishing, Docker evaluation, OS notification delivery or signed automatic replacement. Use System Settings for notification permissions. The app cannot inspect or request that permission. Ego Browser requires local Chromium. See [third-party notices](../../../YOURBUDDY_NOTICES.md) for Design licensing. |

The 2026-12-13 (Asia/Shanghai) replacement `yourbuddy-desktop-0.5.0-mac-arm64.dmg` is 463,472,097 bytes. SHA-256 `4c5d6938e1d866782889cc9ab5e538cca0edce06269547d64dafe7f540d79b43`. [Build commit](https://github.com/istarwyh/yourbuddy/commit/dbaf70241be44fb6f20ecc9f3bb85adf66b7c869). The original tag still points to the first build. [Prototype verification and scope](../../tech/202612/local-validation.md)
