/** Fixture-only checks for blog extraction, mobile formatting and draft read-back. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import '../source-fixture.mjs'

const { articleStats, formatArticle, isWeChatImage, prepareArticle, previewArticle, verifyArticle } = await import('./article.mjs')

const url = 'https://blog.example/posts/article'
const related = 'https://mp.weixin.qq.com/s/earlier'
const imageUrls = ['https://mmbiz.qpic.cn/a/0?wx_fmt=jpg', 'https://mmbiz.qlogo.cn/b/0']
const html = `
<nav>导航</nav><h1 class="article-title">推理时间 &amp; 成本原始 MarkdownHTML</h1>
<article>
<h2>一次请求<a role="anchor" href="#a">¶</a></h2>
<p>回顾<a href="../history">历史文章</a>和流程图，关注首字时间。首字时间会变化。</p>
<p>速度 <span class="katex"><span class="katex-mathml">重复</span><span class="katex-html" aria-hidden="true">V≈1000/T</span></span></p>
<span class="katex-display"><span class="katex"><span class="katex-html">A=B+C</span></span></span>
<img src="../one.webp" alt="甲"><img data-src="/two.webp" alt="乙">
<table><thead><tr><th>阶段</th></tr></thead><tbody><tr><td>生成</td></tr></tbody></table>
<pre><button>复制</button><code><span data-line>请求</span>
<span data-line>    └─ 响应</span></code></pre>
<iframe class="video_iframe" data-vid="clip"></iframe>
<script>脚本</script><style>样式</style><div class="article-end-observer">下一篇</div>
</article><footer>页尾</footer>`

test('blog controls are removed while links, math, photos, code indentation and tables survive the mobile draft', () => {
  const article = prepareArticle({ url, html, highlights: ['首字时间'], links: { 历史文章: related, 流程图: related } })
  assert.equal(article.title, '推理时间 & 成本')
  assert.deepEqual(article.images, [
    { src: 'https://blog.example/one.webp', alt: '甲' }, { src: 'https://blog.example/two.webp', alt: '乙' },
  ])
  assert.match(article.html, /href="https:\/\/blog.example\/history"/)
  assert.doesNotMatch(article.html, /导航|¶|重复|复制|脚本|样式|下一篇|页尾/)
  assert.equal(article.stats.formulas, 2)
  assert.equal(article.stats.codeBlocks, 1)
  assert.throws(() => formatArticle(article, { imageUrls: imageUrls.slice(1) }), /原文顺序/)
  const draft = formatArticle(article, { imageUrls })
  assert.match(draft, /<strong style="color:#0057B8;font-weight:600">首字时间<\/strong>。首字时间/)
  assert.match(draft, /table-layout:fixed/)
  assert.match(draft, /white-space:pre-wrap/)
  assert.match(draft, /请求\n    └─ 响应/)
  const saved = draft.replaceAll(' src=', ' data-src=').replace('/a/0?wx_fmt=jpg', '/a/640')
    .replaceAll(/ data-formula="\w+"/g, '').replace('请求', '请求<img class="ProseMirror-separator">')
  const report = verifyArticle(draft, saved)
  assert.equal(report.ok, true)
  assert.deepEqual(articleStats(saved), report.actual)
  assert.equal(report.actual.wechatLinks, 2)
  assert.equal(report.actual.videos, 1)
  assert.equal(report.actual.images, 2)
  assert.equal(report.actual.formulas, 2)
  assert.deepEqual(report.actual.headings, [1, 0, 0])
  const preview = previewArticle({ ...article, html: saved })
  assert.match(preview, /<h1>推理时间 &amp; 成本<\/h1>/)
  assert.match(preview, /font-size:15px;line-height:1.75/)
  assert.match(preview, /<strong style="color:#0057B8;font-weight:600">首字时间<\/strong>/)
  assert.ok(preview.includes(`<a href="${related}" style="color:#0057B8;font-weight:600">历史文章</a>`))
  assert.match(preview, /<img src="https:\/\/mmbiz.qpic.cn\/a\/640"/)
  assert.match(preview, /阅读原文/)
  assert.doesNotMatch(preview, /<iframe/)
})

test('verified articles stay inline and repeated external sources share a copyable numbered reference', () => {
  const source = '<p><a href="../history">历史</a>与<a href="/history">前文</a>。'
    + `<a href="${related}">微信文章</a>和<a href="/x?i=1&amp;b=2#one"><em>文档</em></a>`
    + '<a href="/guide">指南</a><a href="https://blog.example/x?i=1&amp;b=2#one">原文</a>'
    + '<a href="#here">本节</a><a href="/x?i=1&amp;b=2#two">下节</a></p>'
  const input = { url, html: source, links: { '../history': related, 微信文章: related + '2' } }
  const article = prepareArticle(input)
  const draft = formatArticle(article)
  const stats = articleStats(draft)
  assert.equal(stats.wechatLinks, 3)
  assert.equal(stats.links, 3)
  assert.equal(stats.citations, 4)
  assert.equal(stats.endnotes, 3)
  assert.equal(stats.formulas, 0)
  assert.equal(draft.split(`href="${related}"`).length, 4)
  assert.ok(draft.includes('<em>文档</em><sup>[1]</sup>指南<sup>[2]</sup>原文<sup>[1]</sup>本节下节<sup>[3]</sup>'))
  assert.ok(draft.includes('[1] 文档</strong><br>https://blog.example/x?i=1&amp;b=2#one</p>'))
  assert.equal(draft.split('#one').length, 2)
  const preview = previewArticle({ ...article, html: draft })
  assert.ok(preview.includes(`<a href="${url}">阅读原文</a>`))
  assert.equal(preview.split('参考资料').length, 2)
  assert.equal(verifyArticle(draft, draft).ok, true)
  const lost = verifyArticle(draft, draft.replace('<sup>[1]</sup>', '[1]'))
  assert.equal(lost.textEqual, true)
  assert.equal(lost.endnotesEqual, false)
  assert.equal(lost.ok, false)
  assert.equal(verifyArticle(draft, draft.replace('#two', '#other')).endnotesEqual, false)
  const inline = formatArticle(prepareArticle({ ...input, externalLinks: 'inline' }))
  assert.equal(articleStats(inline).links, 7)
  assert.doesNotMatch(inline, /参考资料/)
  delete article.externalLinks
  assert.equal(formatArticle(article), inline)
  const annotated = formatArticle(prepareArticle({ url, html: '<sup>[1]</sup><a href=" ">空白</a><a href="/x">资料</a>' }))
  assert.ok(annotated.includes('<sup>[1]</sup>空白资料<sup>[2]</sup>'))
  assert.equal(articleStats(annotated).citations, 1)
  const paths = prepareArticle({ url, html: '<p>1/2 <a href="https://blog.example/">首页</a>和<a href="./..">主页</a></p>', links: { '/': related } })
  assert.ok(formatArticle(paths).includes('1/2 <a href='))
  assert.equal(articleStats(formatArticle(paths)).wechatLinks, 2)
  const labels = prepareArticle({ url, html: '<p><a href="/a">前述</a><a href="/a">旧文</a></p>', links: { 旧文: related } })
  assert.equal(articleStats(formatArticle(labels)).wechatLinks, 2)
})

test('matching prose alone cannot mask dropped links, structural edits or replaced media', () => {
  const article = prepareArticle({ url, html, links: { 历史文章: related, 流程图: related } })
  const draft = formatArticle(article, { imageUrls })
  const stripped = verifyArticle(draft, draft.replace(` href="${related}"`, ''))
  assert.equal(stripped.textEqual, true)
  assert.deepEqual(stripped.missingLinks, [related])
  assert.equal(stripped.ok, false)
  assert.equal(verifyArticle(draft, draft.replaceAll('h2', 'h3')).structureEqual, false)
  assert.equal(verifyArticle(draft, draft.replace('    └─', ' └─')).structureEqual, false)
  assert.equal(verifyArticle(draft, draft.replace('A = B + C', '')).formulasEqual, false)
  assert.equal(verifyArticle(draft, draft.replace('data-vid="clip"', 'data-vid="other"')).videosEqual, false)
  assert.equal(verifyArticle(draft, formatArticle(article, { imageUrls: imageUrls.toReversed() })).imagesInOrder, false)
  assert.equal(isWeChatImage(url), false)
  assert.deepEqual(verifyArticle(draft, draft.replace(imageUrls[0], url)).invalidImages, [url])
})

test('draft review distinguishes joined words from changes in HTML spacing', () => {
  const expected = '<p>It is now here.</p><p>Next.</p>'
  const saved = '<p>It is <strong>now</strong>&nbsp; \nhere.</p>\n<p>Next.</p>'
  assert.equal(verifyArticle(expected, saved).ok, true)
  const joined = verifyArticle(expected, '<p>It is nowhere.</p><p>Next.</p>')
  assert.equal(joined.textEqual, false)
  assert.equal(joined.ok, false)
  assert.equal(joined.expected.characters, joined.actual.characters)
})
