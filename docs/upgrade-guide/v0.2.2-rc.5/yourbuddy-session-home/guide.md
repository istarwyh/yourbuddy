---
kind: upgrade-guide
description: "YourBuddy Desktop switches to the Tauri data directory, so sessions created in the separate 0.5.0 directory no longer appear."
---

# YourBuddy Desktop session storage on macOS

English | [中文](guide.zh.md)

## Change

YourBuddy Desktop and its bundled macOS `dsh` command now use `~/Library/Application Support/YourBuddy/dsh-home`. The Tauri edition uses this same directory. It holds sessions, attachments and other Harness data. The desktop profile remains separate from the web profile. Native window preferences and the update state stay in `YourBuddy Desktop/electron-user-data`.

## Migration

1. Quit both applications. Back up both `YourBuddy` and `YourBuddy Desktop` in `~/Library/Application Support/` before opening the new build.
2. Keep `YourBuddy Desktop/dsh-home` if you need sessions or settings created in 0.5.0. The switch leaves these files in place without merging them. Use the original 0.5.0 build to access them.
3. Launch YourBuddy Desktop, open the original project folder and check that a previous conversation and its attachments open. Avoid editing one conversation in both apps at once.
