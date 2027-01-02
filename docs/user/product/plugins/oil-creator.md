# Oil Creator

English | [中文](oil-creator.zh.md)

Application snapshot version: `0.1.0`. Source: [oil-oil/dsh-oil-creator](https://github.com/oil-oil/dsh-oil-creator).

## Problem addressed

Video and article production creates related scripts, recordings, subtitles, covers, publication packages, and performance records. Oil Creator keeps each project anchored to one ordinary local folder instead of hiding its content in a private database.

## Usage

Select the **Content creation** preset, open **Library** from the sidebar or its **More** menu, and ask the Agent to inspect and configure the content workbench. Confirm the proposed library folder before saving it. Create a topic and script first, then bind recording, subtitle, cover, or article workflows as needed. When the video, publish package, and selected covers are ready, open the episode and choose **Prepare drafts**. Oil Creator validates the local inputs before opening any creator page, prepares the enabled video-platform drafts, and reports each platform separately. The optional WeChat Official Account draft remains a separate checkbox.

## Continue a task in Desktop or y8

In 0.6.0, select the `y8` skill and tell your agent which result you want. For example, ask it to check subtitle timing on an exported video without transcribing it again. An agent preparing platform drafts can use the same checked subtitles. Confirm the target platforms and inspect each cover before uploading.

To review a local WeChat edition, open **Library → WeChat edition**, paste the edition ID and choose **Open edition**. Edit the title or source HTML and select **Save new edition**. Give the new ID to your agent. The original remains available and saving locally uploads nothing.

## Prepare a WeChat Official Account draft with y8

[Install the y8 command and Skill](../download.md) and keep YourBuddy Desktop open. Try asking your agent, “Format this blog post for a phone. Keep the full text and all images. Show me the local preview without uploading anything.” Review the headings, code blocks, tables and images in the preview.

Starting with 0.5.7, `y8` keeps WeChat article links clickable. Verify each destination in the account’s publication history. If the linked blog post has a WeChat edition, pass a JSON object to `--links` that maps the original URL or phrase to the verified WeChat article URL.

For other HTTP or HTTPS links, the default setting (`--externalLinks endnotes`) adds a number such as `[1]` after the link text. The **参考资料** (References) section lists the full URL as plain text for readers to copy. **阅读原文** (Read original) still points to the source article.

If the article cites the same external URL twice and no others, both mentions use `[1]`. The preview has two citations (`stats.citations`) and one reference (`stats.endnotes`). To keep external links in the body, use `--externalLinks inline`. WeChat may remove those links when it saves the draft.

To save a draft, give the agent the article and ask it to stop after saving and checking the draft. The agent should look for an existing draft, back it up before editing and reopen the saved copy. Check the links, reference numbers and URLs, image order and formulas. A draft can save successfully even when these checks fail. Preview it on a phone before publication.

The `y8` commands use the local `wechat-publisher` configuration for API access. If WeChat denies access to published articles, check the publication history in the signed-in editor. Use the editor for native videos and multi-article drafts. The commands stop at the draft and cannot publish or send a mass message.

## Reason for default inclusion

A personal AI workbench should support finished media and articles as well as code and documents. The dedicated Preset supplies a content-production persona while the plugin keeps files, stage status, tools, and human review points together.

## Limits

The core local library and script workflow work without optional integrations. Recording and editing remain human actions. Video draft preparation requires Ego Lite and logged-in creator accounts; Oil Creator supplies the publisher configuration from the enabled-platform profile without changing the standalone publisher configuration. WeChat Official Account drafts require AppID, AppSecret, and an API IP allowlist. A run may leave some platforms ready and others blocked; the workbench preserves each result for review or retry. Draft preparation releases retained pages to the user but never clicks final publication, scheduling, or group-send controls. Review paths, generated copy, subtitles, titles, and platform matches before accepting or uploading them.
