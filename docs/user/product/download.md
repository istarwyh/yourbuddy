# Get YourBuddy

English | [中文](download.zh.md)

The current desktop installer is for Apple Silicon Macs. See the release notes for tested macOS versions.

## Download the latest release

Download `yourbuddy-desktop-<version>-mac-arm64.dmg` from the [latest YourBuddy release](https://github.com/istarwyh/yourbuddy/releases/latest). The complete installer includes the runtime and bundled plugins, so the workbench can open offline.

Open the DMG and copy the app to Applications. Open `YourBuddy Desktop.app` from Applications. On first launch it creates a separate profile. Follow the release's system-opening instructions if macOS prompts you. Connect your model account or credentials before making an online request.

If you used the Tauri edition, add your existing project folder as a workspace in YourBuddy Desktop. The new app uses a separate profile; selecting the folder does not establish that your conversation history has transferred. Keep the old profile if you still need its history.

## Updates

For manual upgrades, quit YourBuddy Desktop and replace `YourBuddy Desktop.app` in Applications with the copy from the new DMG. Check the release notes for the supported upgrade method.

The current DMG is ad-hoc signed, is not Apple-notarized, and has no in-app updater. The Tauri updater does not install this edition. For the fixed Tauri download link, see the [Tauri installation guide](installer.md).

See [release status](releases.md) and the [release archives](../../releases/README.md) for tested configurations, checksums, and known limitations. Continue to [first use](start.md) after installation.
