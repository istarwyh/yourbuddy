# Release status

English | [中文](releases.zh.md)

Install from a single DMG. Builds with **Check for Updates** download future versions automatically.

## Current release

[Open the latest release](https://github.com/istarwyh/yourbuddy/releases/latest) for the complete Apple Silicon installer. When an update is ready and tasks have finished, quit with **⌘Q** and reopen the app. If your menu lacks **Check for Updates**, [replace the app once](download.md).

## How do I check my plugins after upgrading?

Ask the agent to open a public page. [Agent Browser](plugins/ego-browser.md) prefers Ego Lite and offers to install it if needed. Watch the page in the Ego Lite window or, when using Chrome, in the sidebar.

New profiles enable six [official plugins](plugins/index.md) by default. Open **Plugins** to review permissions and charges or turn individual plugins off. If you previously disabled computer use, the upgrade keeps it off.

## Where are my conversations after upgrading?

Starting with 0.5.1, the desktop app and bundled CLI use the original YourBuddy folder. Quit the older app and open the original project folder to see compatible sessions and local attachments.

**Conversations created in 0.5.0 disappear from the list.** Their files and plugin settings stay in the separate folder without an automatic merge. This includes the workbench name and headline. To reuse them, enter them again in General settings. Back up [both folders](troubleshooting.md) before switching.

## Release history and evidence

[All GitHub Releases](https://github.com/istarwyh/yourbuddy/releases) retain downloadable versions. The repository's immutable [release archives](../../releases/README.md) retain version-specific evidence and known limitations. A successful build does not by itself establish native startup, updater installation, Apple Developer signing, or notarization; consult the selected version's record for those results.

Continue to the [download page](download.md) or [first use](start.md).
