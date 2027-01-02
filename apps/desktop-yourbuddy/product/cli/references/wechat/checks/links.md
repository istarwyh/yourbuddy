# 内链和脚注核对

默认 --externalLinks endnotes。已有微信文章链接和核实后的替换链接留在正文，其余 HTTP(S) 外链按首次出现顺序标 [1]、[2]，文末「参考资料」列出标题和可复制的完整网址。相同网址共用编号，查询参数或片段不同则分别编号。检查 stats.wechatLinks、stats.citations（引用次数）、stats.endnotes（不同网址数）和 stats.htmlLength。仅在用户指定保留外部超链接时用 --externalLinks inline，说明微信可能移除链接。旧版本不会自动重排，需重新 prepare。用编辑器排版也遵循相同规则，保留指向源文章的「阅读原文」。

回读时单独检查 endnotesEqual 和 missingLinks，逐项核对编号、网址及微信文章去向。缺失、错位或改写时报告差异，不能把正文文字相同当作通过。
