# Get YourBuddy

English | [中文](download.zh.md)

The current desktop installer is for Apple Silicon Macs. See the release notes for tested macOS versions.

## Download the latest release

Download `yourbuddy-desktop-<version>-mac-arm64.dmg` from the [latest YourBuddy release](https://github.com/istarwyh/yourbuddy/releases/latest). The DMG includes the runtime and [default plugins](plugins/index.md), so the workbench can open offline. Local voice input needs a separate SenseVoice model download. Cloud speech features require DeepSeek credentials and incur charges.

Open the DMG and copy the app to Applications. Open `YourBuddy Desktop.app` from Applications. Follow the release's system-opening instructions if macOS prompts you. Connect your model account or credentials before making an online request.

## Install the y8 command and Skill

Starting with 0.5.5, external agents can use `y8` to find and edit drafts in the desktop Library. In 0.6.0 the same command can also run creation jobs and upload platform drafts. **While Desktop is running, every process under the same Mac account has read and edit access by default.** To limit access, choose Read only or Off in Settings → General → YourBuddy CLI.

Move the app to Applications, open it and run these commands in Terminal.

```sh
"/Applications/YourBuddy Desktop.app/Contents/Resources/runtime/cli/bin/y8" setup
~/.local/bin/y8 capabilities --json
```

The first command links `~/.local/bin/y8` and `~/.agents/skills/y8` to the app. The second lists available operations. Include `~/.local/bin` in `PATH` to run `y8` directly. Reload skills in Codex or another agent, or load `~/.agents/skills/y8/SKILL.md` manually.

With 0.5.6 or later, look for `wechat.*` in the command list. Ask your agent to [prepare a WeChat Official Account draft](plugins/oil-creator.md) or generate a local preview without WeChat credentials.

If an agent encounters a problem with `y8`, have it first record the app version, steps to reproduce, expected result and actual error. Remove credentials, local paths, account identifiers and draft content. Search [YourBuddy issues](https://github.com/istarwyh/yourbuddy/issues) for an existing report. With permission to post publicly, the agent can add evidence there or open a new issue with `y8` in the title. Otherwise, keep the report local for review.

## Session history

Starting with 0.5.1, YourBuddy Desktop uses the Tauri session directory for everyone. On the same Mac under the same macOS account, you can open compatible conversations and their local attachments directly. Quit the previous app first. If a project is missing, add its original folder as a workspace. Avoid editing the same conversation in both apps at once.

Upgrading from 0.5.0 leaves its separate session and plugin profile files on disk. YourBuddy Desktop does not merge or display those sessions. Back up both [data directories](troubleshooting.md) before switching if you need those records.

## Updates

YourBuddy checks the stable release at startup and downloads a complete update in the background. When the update is ready, let tasks finish, quit with **⌘Q** and reopen the app to use the new version. Hiding the window keeps the app running. You can also choose **Check for Updates** from the macOS **YourBuddy Desktop** menu and follow the prompts to install and restart.

If the application menu in 0.5.0 has no **Check for Updates** command, replace the app once. Quit, download the current DMG above and drag the app into Applications to replace the existing copy. Later updates require a higher version number.

Launch from a writable Applications folder. Keep working locally while offline. The app retries checks after connectivity returns. If a download fails, check the network and available disk space. Updates require room for both the disk image and a new copy of the app.

YourBuddy verifies its release signature and the disk image checksum. The app uses ad-hoc signing and has no Apple notarization. The Tauri updater does not install this edition. For the older installer, see the [Tauri installation guide](installer.md).

See [release status](releases.md) and the [release archives](../../releases/README.md) for tested configurations, checksums, and known limitations. Continue to [first use](start.md) after installation.
