---
kind: upgrade-guide
description: YourBuddy Desktop 0.6.0 consolidates the four bundled creation skills under y8.
---

# Use y8 for creation workflows

English | [中文](guide.zh.md)

## Change

YourBuddy Desktop 0.6.0 exposes one bundled creation skill, `y8`. Prompts that select `creator-workbench`, `video-publisher`, `oil-video-article` or `wechat-publisher` by name no longer select a product skill. Independently installed skills remain in place. The existing CLI access setting also applies to video jobs, frame extraction and platform draft uploads.

## Migration

1. Keep Desktop open and select `y8`. Use the creation workflow for an episode or choose the publishing, video or WeChat task from the generated index. Replace links to `references/wechat.md` with `references/wechat/index.md`.
2. Run `y8 capabilities --json` and look up the required operation with `y8 describe <id> --json`. Existing command names and draft IDs still work. Keep any pending edits and read the latest draft before saving.
3. Review **Settings → General → YourBuddy CLI**. Select **Read only** to allow inspection while preventing writes and uploads, or **Off** to disable CLI access.
