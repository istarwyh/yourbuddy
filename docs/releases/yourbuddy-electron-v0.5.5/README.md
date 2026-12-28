# YourBuddy Desktop 0.5.5

English | [中文](README.zh.md)

## User notes

Ask a local agent such as Codex to find a draft in your YourBuddy Library, edit its script and read it back. The `y8` command and `y8` Skill use the same running DSH Host as Desktop. Open the draft in the Library to see the result. If you have unsaved edits, finish them in Desktop and ask the agent to read the draft again before replacing the script.

**By default, every process under the same Mac account can read and edit drafts while Desktop is running.** This applies even before you install the command links. To limit access, choose **Read only** or **Off** in Settings → General → YourBuddy CLI. Your saved choice takes precedence.

### Install the command and Skill

On an Apple Silicon Mac, drag YourBuddy Desktop from the DMG to Applications. To upgrade from 0.5.4, wait for the update and active tasks to finish, quit with **⌘Q** and reopen the app. Keep it running and run these commands in Terminal.

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
~/.local/bin/y8 capabilities --json
~/.local/bin/y8 library list --json
```

The first command links `~/.local/bin/y8` and `~/.agents/skills/y8` to the installed app. It adds the `yourbuddy` compatibility alias if the name is free. Add `~/.local/bin` to your `PATH` to use `y8` directly. Reload skills in your agent, or point it to `~/.agents/skills/y8/SKILL.md`. The other two commands list the available operations and drafts. [Command examples](../../../apps/desktop-yourbuddy/README.md#cli)

### WeChat publishing

The Coding and Content creation presets use your project's `.agents/skills/wechat-publisher/` when it contains the publishing instructions and their scripts. Keep custom instructions there so they survive app updates. The Library's draft button still runs the bundled publisher.

## Verification

Starting at 10:37 on December 28, 2026 (Asia/Shanghai), the `yourbuddy-electron-v0.5.5` candidate was built and exercised on macOS 27.3 arm64 with [product source](https://github.com/istarwyh/yourbuddy/commit/e20906db038755cb90bedc844e582d8f091c82eb) and [DSH 0.3.0-rc.5](../../../apps/desktop-yourbuddy/assembly.json). Tests used disposable home directories, a synthetic draft and a local sign-in service. [Commands and results](checks.txt)

| Scenario | Status | Evidence |
|---|---|---|
| Installation and update | Passed | The [installation test](../../../apps/desktop-yourbuddy/smoke-install.mjs) copied the app from the image and checked the signature, first launch, cold restart and a simulated update receipt from 0.5.4. The updater offered the signed release to 0.5.3 and 0.5.4 and skipped 0.5.5 and 0.5.6. |
| Command and Skill | Passed | Two runs of `setup` installed the same links. Both commands returned identical help. Codex found one enabled user Skill named `y8` pointing to the packaged file. With Desktop closed, the command reported `HOST_NOT_RUNNING`. |
| Local permissions | Passed | Editing worked immediately. [Changing access](screenshots/cli-access.png) to Off blocked access. Read only permitted listing drafts and excluded creation and replacement. |
| Library and session | Passed | The [packaged CLI test](../../../apps/desktop-yourbuddy/product/cli/smoke.mjs) created and wrote a draft. Delaying one autosave produced `CONFLICT` on an external write. The CLI read the desktop edit after blur and the [open editor](screenshots/library.png) refreshed on the next CLI write. When y8 saved first, the editor kept a selectable, read-only copy of the unsaved text. Reopening loaded the latest version and allowed editing again. The Creator guide reported the Library ready in a new session. |
| WeChat publishing | Passed | Keyless replay selected the project Skill. Packaging compared bundled instructions with the refresh patch. No post was sent. |

## Source and publication

All 272 checksums in the [Ego Browser source bundle](yourbuddy-0.5.5-ego-browser-0.18.0-source.tar.gz) passed. Offline packaging and a TypeScript rebuild each matched the release plugin byte for byte. [Third-party notices](../../../YOURBUDDY_NOTICES.md) · [Tag source ZIP containing this folder](https://github.com/istarwyh/yourbuddy/archive/refs/tags/yourbuddy-electron-v0.5.5.zip)

**Release.** [0.5.5](https://github.com/istarwyh/yourbuddy/releases/tag/yourbuddy-electron-v0.5.5) uses a single [Apple Silicon DMG](https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-electron-v0.5.5/yourbuddy-desktop-0.5.5-mac-arm64.dmg). The app uses ad-hoc signing without Apple notarization. This record covers the release candidate. Public download, a live device update and website deployment require post-publication checks.

**Website.** The [bilingual download guide](../../user/product/download.md) covers setup and permission scope. Local builds and link checks passed for 63 pages.

**Scope.** No live model, Antigravity or real account sign-in was exercised. Intel Macs, Windows and Linux are outside this desktop release.

`yourbuddy-desktop-0.5.5-mac-arm64.dmg` · 465,006,441 bytes · SHA-256 `bce004d9d222d27864a0186bab0ad036200a212694aa285b3fb19fe4d2171ee9`
