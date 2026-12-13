---
kind: upgrade-guide
description: "YourBuddy Desktop enables six plugins by default, replacing Todo tools and allowing agents to search earlier sessions in the same working directory."
---

# YourBuddy Desktop plugin defaults

English | [中文](guide.zh.md)

## Change

YourBuddy Desktop 0.5.2 supplies Side conversations, Timeline, Voice input, Read aloud, Session search and Computer use in the DMG. New and existing desktop profiles gain these defaults on first adoption. Timeline replaces Todo tools and can make additional model requests for timed reports. All agents can search earlier sessions in the same working directory. Search results can enter model requests. See [plugin settings and requirements](../../../user/product/plugins/index.md).

## Migration

1. Open **Plugins** before sending a message. If earlier sessions contain sensitive information, disable **Session search**. Disable **Computer use** if agents should have no computer controls. macOS permissions remain under your control.
2. To keep Todo tools, disable **Timeline** or turn off **Replace Todo tools** in its settings. You can also disable **Generate timed reports** and **Auto-open sidebar** independently.
3. Restart the app and confirm the plugin switches retain your choices. To check side conversations, open a conversation with a completed reply and choose **Side Chat** in the workbench. A branch opens with its own input box.
