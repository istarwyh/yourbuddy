# Get YourBuddy

English | [中文](download.zh.md)

YourBuddy runs on Apple Silicon Macs with macOS 13.5 or later. Check the selected release's notes for tested macOS versions and optional tool requirements.

## Download the latest release

Open the [latest YourBuddy release](https://github.com/istarwyh/yourbuddy/releases/latest) and match the installer to its filename.

| If you see | Choose |
|---|---|
| `yourbuddy-desktop-<version>-mac-arm64.dmg` | The complete Electron installer. It carries the runtime and the release's bundled plugins and can open the workbench offline. |
| `yourbuddy-<version>-bootstrap-macos-arm64.dmg` and `yourbuddy-<version>-offline-macos-arm64.dmg` | Choose Bootstrap for a smaller download that can fetch missing components on first launch. Choose Offline to install with the bundled component seeds. |

Open the DMG and copy the app to Applications. The Electron edition appears as `YourBuddy Desktop.app` and starts with a separate profile. Follow the release's system-opening instructions if macOS prompts you. Connect your model account or credentials before making an online request.

## Updates

The Electron edition checks its own update channel and downloads updates in the background. To check manually, use **Check for Updates…** in the application menu. For the Tauri edition, use **Settings → General → Application lifecycle → Check for updates**. The [terminal installer guide](installer.md) covers releases that ship `install-yourbuddy.sh`.

See [release status](releases.md) and the [release archives](../../releases/README.md) for tested configurations, checksums, and known limitations. Continue to [first use](start.md) after installation.
