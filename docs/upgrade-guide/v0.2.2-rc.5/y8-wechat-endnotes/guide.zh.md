---
kind: upgrade-guide
description: y8 新排版的公众号文章默认将普通外部超链接改为编号脚注。
---

# 在 y8 微信排版中保留外部超链接

[English](guide.md) | 中文

## 变更

原先 `y8 wechat article prepare` 将普通 HTTP(S) 链接留在正文。新版本默认在正文标号，将网址列入文末参考资料。统计超链接或读取外部 `href` 的脚本会看到更少的链接。已保存的版本和正文中的微信文章链接保持原样。

## 迁移

1. 运行 `y8 describe wechat.article.prepare --json`，确认当前 Host 提供 `externalLinks`。
2. 需要旧版输出时，给 `y8 wechat article prepare` 增加 `--externalLinks inline`。确认 `data.externalLinks` 为 `inline`，检查 `data.body` 文件中的超链接。
3. 使用默认排版时，读取 `data.stats.citations` 统计引用次数，读取 `data.stats.endnotes` 统计不同网址数。保存后检查 `y8 wechat article verify` 输出的 `data.endnotesEqual`。
