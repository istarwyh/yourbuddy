---
kind: upgrade-guide
description: New y8 WeChat editions replace ordinary external hyperlinks with numbered references by default.
---

# Keep external hyperlinks in a y8 WeChat edition

English | [中文](guide.zh.md)

## Change

`y8 wechat article prepare` kept ordinary HTTP(S) links in the body. New editions place each destination in a numbered list of references. Scripts that count anchors or expect an external `href` will see fewer links. Existing editions and inline WeChat articles retain their links.

## Migration

1. Run `y8 describe wechat.article.prepare --json` and check that the running Host offers `externalLinks`.
2. To keep the previous output, add `--externalLinks inline` to `y8 wechat article prepare`. Check that `data.externalLinks` is `inline` and inspect the anchors in `data.body`.
3. To use the default, count citations in `data.stats.citations` and distinct destinations in `data.stats.endnotes`. After saving, check `data.endnotesEqual` in the output of `y8 wechat article verify`.
