# Get YourBuddy

English | [中文](download.zh.md)

The current desktop installer is for Apple Silicon Macs. See the release notes for tested macOS versions.

## Download the latest release

Download `yourbuddy-desktop-<version>-mac-arm64.dmg` from the [latest YourBuddy release](https://github.com/istarwyh/yourbuddy/releases/latest). The complete installer includes the runtime and bundled plugins, so the workbench can open offline.

Open the DMG and copy the app to Applications. Open `YourBuddy Desktop.app` from Applications. On first launch it creates a separate profile. Follow the release's system-opening instructions if macOS prompts you. Connect your model account or credentials before making an online request.

If you used the Tauri edition, add your existing project folder as a workspace in YourBuddy Desktop. The new app uses a separate profile; selecting the folder does not establish that your conversation history has transferred. Keep the old profile if you still need its history.

## Updates

YourBuddy checks the stable release at startup and downloads a complete update in the background. When the update is ready, let tasks finish, quit with **⌘Q** and reopen the app to use the new version. Hiding the window keeps the app running. You can also choose **Check for Updates** from the macOS **YourBuddy Desktop** menu and follow the prompts to install and restart.

Already installed 0.5.0? If the application menu has no **Check for Updates** command, replace the app once. Quit, download the current DMG above and drag the app into Applications to replace the existing copy. Later updates use higher version numbers and keep the existing profile.

Launch from a writable Applications folder. Keep working locally while offline. The app retries checks after connectivity returns. If a download fails, check the network and available disk space. Updates require room for both the disk image and a new copy of the app.

YourBuddy verifies its release signature and the disk image checksum. The app uses ad-hoc signing and has no Apple notarization. The Tauri updater does not install this edition. For the older installer, see the [Tauri installation guide](installer.md).

See [release status](releases.md) and the [release archives](../../releases/README.md) for tested configurations, checksums, and known limitations. Continue to [first use](start.md) after installation.
