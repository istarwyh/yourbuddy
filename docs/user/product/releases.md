# Release status

English | [中文](releases.zh.md)

Install from a single DMG. Builds with **Check for Updates** download future versions automatically.

## Current release

[Open the latest release](https://github.com/istarwyh/yourbuddy/releases/latest) for the complete Apple Silicon installer. When an update is ready and tasks have finished, quit with **⌘Q** and reopen the app. If your menu lacks **Check for Updates**, [replace the app once](download.md).

## What changes in 0.5.2?

The workbench can enable the official side conversation plugin again. Six [official plugins](plugins/index.md) are enabled by default, including side conversations, task tracking, voice input, read aloud, session search and computer use. Review permissions and charges before using them. You can turn each one off in **Plugins**.

## Where are my conversations after upgrading?

Starting with 0.5.1, the desktop app and bundled CLI use the original YourBuddy folder. Quit the older app and open the original project folder to see compatible sessions and local attachments.

**Conversations created in 0.5.0 disappear from the list.** Their files and plugin settings stay in the separate folder without an automatic merge. This includes the workbench name and headline. To reuse them, enter them again in General settings. Back up [both folders](troubleshooting.md) before switching.

## Release history and evidence

[All GitHub Releases](https://github.com/istarwyh/yourbuddy/releases) retain downloadable versions. The repository's immutable [release archives](../../releases/README.md) retain version-specific evidence and known limitations. A successful build does not by itself establish native startup, updater installation, Apple Developer signing, or notarization; consult the selected version's record for those results.

Continue to the [download page](download.md) or [first use](start.md).
