/** Transform blog HTML into a mobile article and compare a saved draft with its submitted body. */
import { parse } from 'parse5'
import { rejectContent } from '../errors.mjs'

const emphasis = 'color:#0057B8;font-weight:600'
const styles = {
  a: emphasis,
  section: 'font-size:15px;line-height:1.75;color:#282e35;text-align:left;overflow-wrap:anywhere',
  p: 'margin:0 0 15px',
  h2: 'font-weight:700;font-size:17px;line-height:1.55;margin:32px 0 16px;border-left:3px solid #0057B8;padding-left:9px',
  h3: 'font-weight:700;font-size:16px;margin:24px 0 12px',
  h4: 'font-weight:700;font-size:15px;margin:20px 0 10px',
  ul: 'padding-left:1.2em;margin:0 0 16px',
  ol: 'padding-left:1.5em;margin:0 0 16px',
  li: 'margin:0 0 10px',
  img: 'display:block;width:100%;height:auto;margin:16px auto',
  blockquote: 'margin:15px 0;border-left:3px solid #d9e2eb;padding-left:10px;color:#48566b',
  pre: 'font:12px/1.6 monospace;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-all;background:#f5f7fa;padding:10px',
  code: 'font-size:14px',
  table: 'width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;line-height:1.6;margin:16px 0',
  thead: 'background:#e6eff9;color:#183b63',
  th: 'padding:7px 4px;vertical-align:top',
  td: 'padding:7px 4px;vertical-align:top',
}
const allowed = new Set([...Object.keys(styles), 'strong', 'em', 's', 'del', 'u', 'sup', 'sub', 'br',
  'hr', 'tbody', 'tr', 'tfoot', 'caption', 'h1', 'h5', 'h6', 'video', 'iframe', 'mp-video', 'source'])
const skip = new Set(['script', 'style', 'template', 'noscript', 'svg', 'button', 'form', 'nav', 'aside', 'footer'])
const videoTags = new Set(['video', 'iframe', 'mp-video'])

function attr(node, name) {
  return node?.attrs?.find(item => item.name === name)?.value ?? ''
}

function escape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function absolute(value, base) {
  const url = typeof value === 'string' && value.trim() && URL.parse(value, base || undefined)
  return url && ['http:', 'https:'].includes(url.protocol) ? url.href : ''
}

function classes(node) {
  return attr(node, 'class').split(/\s+/)
}

function ignored(node) {
  return skip.has(node.tagName) || attr(node, 'role') === 'anchor'
    || (attr(node, 'aria-hidden') === 'true' && !classes(node).includes('katex-html'))
    || classes(node).some(name => ['katex-mathml', 'ProseMirror-separator', 'article-end-observer', 'breadcrumb-container'].includes(name))
}

function* elements(node) {
  if (node.tagName) yield node
  for (const child of node.childNodes ?? []) {
    if (child.tagName && !ignored(child)) yield* elements(child)
  }
}

const blocks = /^(article|section|div|p|blockquote|h[1-6]|li|td|th|pre|hr)$/

function text(node, separateBlocks = false) {
  if (node.nodeName === '#text') return node.value
  if (!node.tagName || ignored(node)) return ''
  if (node.tagName === 'br') return '\n'
  const value = node.childNodes.map(child => text(child, separateBlocks)).join('')
  return separateBlocks && blocks.test(node.tagName) ? '\n' + value + '\n' : value
}

function prose(node) {
  return text(node, true).replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim()
}

function imageSource(node) {
  return attr(node, 'data-src') || attr(node, 'src')
}

function body(html) {
  const nodes = [...elements(parse(html))]
  const tag = name => nodes.find(node => node.tagName === name)
  const root = tag('article') ?? tag('main') ?? tag('body')
  const heading = nodes.find(node => classes(node).includes('article-title')) ?? tag('h1') ?? tag('title')
  const metadata = nodes.find(node => attr(node, 'property') === 'og:title')
  const title = heading ? text(heading) : attr(metadata, 'content')
  return { root, title, heading }
}

function formula(node) {
  if (classes(node).includes('katex-display')) return 'block'
  if (classes(node).includes('katex')) return 'inline'
  return attr(node, 'data-formula')
}

function formulaText(node) {
  return text(node).replaceAll('\u00a0', ' ').replace(/\s*([≈+−×/=])\s*/g, ' $1 ').trim()
}

function videoId(node) {
  const src = imageSource(node) || imageSource(node.childNodes.find(child => child.tagName === 'source'))
  return attr(node, 'data-vid') || attr(node, 'vid') || URL.parse(src)?.searchParams.get('vid') || src
}

function highlighted(value, phrases, insideLink) {
  let result = ''
  while (value) {
    let index = value.length
    let match
    for (const [phrase, decoration] of phrases) {
      const start = value.indexOf(phrase)
      if (start >= 0 && start < index && !(insideLink && decoration.href)) {
        match = phrase
        index = start
      }
    }
    result += escape(value.slice(0, index))
    if (!match) break
    const { bold, href } = phrases.get(match)
    const content = bold ? `<strong style="${emphasis}">${escape(match)}</strong>` : escape(match)
    result += href ? `<a href="${escape(href)}" style="${emphasis}">${content}</a>` : content
    value = value.slice(index + match.length)
    phrases.delete(match)
  }
  return result
}

function wechatArticle(href) {
  const url = URL.parse(href)
  return url?.hostname === 'mp.weixin.qq.com' && /^\/s(?:\/|$)/.test(url.pathname)
}

function references(notes) {
  if (!notes.size) return ''
  const items = [...notes].map(([href, { number, label }]) =>
    `<p><strong>[${number}] ${escape(label)}</strong><br>${escape(href)}</p>`)
  return '<section style="margin-top:32px;border-top:1px solid #d7dde4;font-size:13px;color:#526172;line-height:1.6;overflow-wrap:anywhere">'
    + '<p style="color:#24354b;font-size:16px;font-weight:600;margin:16px 0 8px">参考资料</p>'
    + '<p>网址可复制，也可点文末「阅读原文」查看。</p>' + items.join('') + '</section>'
}

function render(root, { url, heading, imageUrls = [], highlights = [], links = {}, externalLinks, mode }) {
  const styled = mode === 'format'
  const notes = new Map()
  const reserved = new Set(styled ? [...elements(root)].filter(node => node.tagName === 'sup').map(prose) : [])
  let number = 0
  const replacements = new Map(Object.entries(links).filter(([key]) => absolute(key)))
  const phrases = new Map()
  for (const phrase of new Set([...highlights, ...Object.keys(links)])) {
    const href = replacements.has(phrase) ? '' : absolute(links[phrase], url)
    if (phrase && (href || highlights.includes(phrase))) phrases.set(phrase, { bold: highlights.includes(phrase), href })
  }
  let index = 0
  function visit(node, insideLink = false) {
    if (node.nodeName === '#text') return highlighted(node.value, phrases, insideLink)
    if (!node.tagName || node === heading || ignored(node)) return ''
    const children = linked => node.childNodes.map(child => visit(child, linked)).join('')
    let tag = node.tagName
    const math = formula(node)
    if (math) tag = math === 'block' ? 'p' : 'strong'
    if (tag === 'b') tag = 'strong'
    if (tag === 'i') tag = 'em'
    if (tag === 'figcaption') tag = 'p'
    if (!allowed.has(tag) && !(mode === 'preview' && tag === 'span')) return children(insideLink)
    let attrs = ''
    let style = styled ? styles[tag] : ''
    if (mode === 'preview') style = attr(node, 'style')
    if (math) {
      attrs = ` data-formula="${escape(math)}"`
      if (styled && math === 'block') style = 'margin:15px 0;padding:12px 8px;background:#f1f6fb;text-align:center;font-size:14px;font-weight:600;color:#0057B8'
    } else if (tag === 'img') {
      const src = absolute(imageUrls[index++] ?? imageSource(node), url)
      if (!src && mode !== 'preview') rejectContent('正文图片需要可访问的 HTTP(S) 地址。')
      attrs = ` src="${escape(src)}" alt="${escape(attr(node, 'alt'))}"`
    } else if (tag === 'a') {
      const href = attr(node, 'href')
      const target = absolute(href, url)
      if (!target || href.trimStart().startsWith('#')) return children(insideLink)
      const label = prose(node)
      const replacement = replacements.get(target) || phrases.get(label)?.href
      if (replacement && phrases.has(label)) phrases.set(label, { ...phrases.get(label), href: '' })
      const destination = wechatArticle(target) ? target : absolute(replacement, url) || target
      if (styled && externalLinks === 'endnotes' && !wechatArticle(destination)) {
        if (!notes.has(destination)) {
          const name = label && label !== destination ? label : new URL(destination).hostname
          do { number++ } while (reserved.has(`[${number}]`))
          notes.set(destination, { number, label: name })
        }
        return `${children(true)}<sup>[${notes.get(destination).number}]</sup>`
      }
      attrs = ` href="${escape(destination)}"`
    } else if (videoTags.has(tag) || tag === 'source') {
      const src = absolute(imageSource(node), url)
      const vid = attr(node, 'data-vid') || attr(node, 'vid')
      if (tag === 'iframe' && !vid && !classes(node).includes('video_iframe') && !URL.parse(src)?.searchParams.has('vid')) return ''
      if (mode === 'preview' && tag === 'iframe') return '<p>视频请在微信中预览</p>'
      if (src) attrs += ` src="${escape(src)}"`
      if (vid) attrs += ` data-vid="${escape(vid)}"`
      if (tag === 'iframe') attrs += ' class="video_iframe"'
      if (tag === 'video') attrs += ' controls'
    } else if (tag === 'table' && mode !== 'prepare') {
      attrs = ' border="1" bordercolor="#d9e2eb"'
    } else if (tag === 'td' || tag === 'th' || tag === 'ol') {
      for (const name of tag === 'ol' ? ['start'] : ['rowspan', 'colspan']) {
        if (/^\d+$/.test(attr(node, name))) attrs += ` ${name}="${attr(node, name)}"`
      }
    }
    if (style) attrs += ` style="${escape(style)}"`
    const open = `<${tag}${attrs}>`
    if (['img', 'br', 'hr', 'source'].includes(tag)) return open
    if (math) return `${open}${escape(formulaText(node))}</${tag}>`
    if (tag === 'pre') return `${open}<code>${escape(text(node))}</code></pre>`
    const value = tag === 'code' ? escape(text(node)) : children(insideLink || tag === 'a')
    return `${open}${value}</${tag}>`
  }
  return root.childNodes.map(child => visit(child)).join('').trim() + references(notes)
}

function inspect(html) {
  const { root } = body(html)
  const nodes = [...elements(root)]
  const all = tag => nodes.filter(node => node.tagName === tag)
  const value = prose(root)
  const images = all('img').map(node => ({ src: imageSource(node), alt: attr(node, 'alt') }))
  const links = all('a').filter(node => attr(node, 'href')).map(node => ({
    href: attr(node, 'href'), label: prose(node),
  }))
  const videos = nodes.filter(node => videoTags.has(node.tagName)).map(videoId)
  const paragraphs = all('p').map(prose)
  const start = paragraphs.lastIndexOf('参考资料')
  const endnotes = start < 0 ? [] : paragraphs.slice(start + 1).filter(line => /^\[\d+\] .+ https?:\/\/\S+$/.test(line))
  const numbers = new Set(endnotes.map(line => line.split(' ', 1)[0]))
  const citations = all('sup').map(prose).filter(mark => numbers.has(mark))
  // WeChat can drop data attributes but preserves the formula's paragraph or bold run.
  const formulas = nodes.filter(node => (node.tagName === 'p' || node.tagName === 'strong')
    && (formula(node) || (node.childNodes.every(child => !child.tagName) && /[≈=]/.test(text(node))
      && !/^\[\d+\] /.test(text(node)))))
    .map(prose)
  const structure = nodes.filter(node => /^(h[1-6]|table|tr|td|th|li|pre)$/.test(node.tagName)).map(node => [
    node.tagName, node.tagName === 'pre' ? text(node) : prose(node), attr(node, 'rowspan'), attr(node, 'colspan'),
  ])
  const stats = {
    characters: value.replaceAll(' ', '').length, headings: ['h2', 'h3', 'h4'].map(tag => all(tag).length),
    tables: all('table').length, cells: all('td').length + all('th').length, lists: all('li').length,
    codeBlocks: all('pre').length, formulas: formulas.length, images: images.length, videos: videos.length, links: links.length,
    wechatLinks: links.filter(link => URL.parse(link.href)?.hostname === 'mp.weixin.qq.com').length,
    citations: citations.length, endnotes: endnotes.length,
    htmlLength: html.length,
  }
  return { stats, value, structure, images, videos, formulas, links, citations, endnotes }
}

/**
 * Count body text and resources in a formatted edition or a saved draft.
 * @param html Article body HTML.
 * @returns Counts for the supplied version, excluding editor controls.
 */
export function articleStats(html) {
  return inspect(html).stats
}

// Resolve before formatting so a verified article covers earlier references with different wording.
function resolveLinks(root, url, links) {
  const resolved = new Map(Object.entries(links))
  if (!resolved.size) return links
  for (const key of Object.keys(links)) {
    const target = absolute(key) || (/^(?:\.{0,2}\/|\?)/.test(key) && absolute(key, url))
    if (target && key !== target) {
      resolved.delete(key)
      if (!resolved.has(target)) resolved.set(target, links[key])
    }
  }
  const anchors = []
  for (const node of elements(root)) {
    if (node.tagName !== 'a') continue
    const href = attr(node, 'href')
    const target = absolute(href, url)
    if (!target || href.trimStart().startsWith('#')) continue
    if (href !== target && Object.hasOwn(links, href)) {
      resolved.delete(href)
      if (!resolved.has(target)) resolved.set(target, links[href])
    }
    anchors.push({ target, label: prose(node) })
  }
  for (const { target, label } of anchors) {
    if (!resolved.has(label) || absolute(label)) continue
    if (!resolved.has(target) && !wechatArticle(target)) resolved.set(target, resolved.get(label))
    resolved.delete(label)
  }
  return Object.fromEntries(resolved)
}

/**
 * Extract the complete article with resolved resources and no site controls.
 * @param input HTML fragment or blog page, source URL, optional title and inline annotations.
 * @returns Unstyled body, ordered source images, annotations and source counts.
 */
export function prepareArticle({ html, url, title, highlights = [], links = {}, externalLinks = 'endnotes' }) {
  const page = body(html)
  const clean = render(page.root, { url, heading: page.heading, mode: 'prepare' })
  const { stats, images } = inspect(clean)
  const headline = (title || page.title).replace(/原始\s*Markdown\s*HTML\s*$/i, '').trim()
  return { title: headline, html: clean, url, images, stats, highlights, links: resolveLinks(page.root, url, links), externalLinks }
}

/**
 * Apply phone typography, photo replacements and annotations without truncating the body.
 * @param article Prepared article.
 * @param options Optional ordered CDN URLs, highlight phrases and phrase-to-URL links.
 * @returns Inline-styled HTML suitable for a WeChat draft body.
 */
export function formatArticle(article, { imageUrls = [], highlights = article.highlights, links = article.links } = {}) {
  if (imageUrls.length && imageUrls.length !== article.images.length) {
    rejectContent('请按原文顺序逐张提供正文图片地址。')
  }
  const { root } = body(article.html)
  const content = render(root, { url: article.url, imageUrls, highlights, links, externalLinks: article.externalLinks, mode: 'format' })
  return `<section style="${styles.section}">${content}</section>`
}

function photoId(src) {
  const url = URL.parse(src)
  if (!url || !['https:', 'http:'].includes(url.protocol)
    || !/^mmbiz(?:-[\w-]+)?\.(qpic|qlogo)\.cn$/.test(url.hostname)) return ''
  return url.pathname.replace(/\/(0|640)$/, '').replace(/^\/$/, '')
}

/**
 * Recognize a WeChat-hosted image URL.
 * @param src Image URL.
 * @returns Whether the URL has a usable WeChat CDN path.
 */
export function isWeChatImage(src) {
  return Boolean(photoId(src))
}

/**
 * Compare the submitted HTML with WeChat's stored body, including stripped links and reordered media.
 * @param expectedHtml Submitted HTML with CDN image URLs.
 * @param actualHtml Body returned by the draft reader.
 * @returns Counts and independent text, structure, photo, video and link checks.
 */
export function verifyArticle(expectedHtml, actualHtml) {
  const before = inspect(expectedHtml)
  const after = inspect(actualHtml)
  const textEqual = before.value === after.value
  const structureEqual = JSON.stringify(before.structure) === JSON.stringify(after.structure)
  const videosEqual = JSON.stringify(before.videos) === JSON.stringify(after.videos)
  const formulasEqual = JSON.stringify(before.formulas) === JSON.stringify(after.formulas)
  const endnotesEqual = JSON.stringify(before.citations) === JSON.stringify(after.citations)
    && JSON.stringify(before.endnotes) === JSON.stringify(after.endnotes)
  const invalidImages = after.images.map(({ src }) => src).filter(src => !photoId(src))
  const imagesInOrder = before.images.length === after.images.length
    && before.images.every(({ src }, index) => photoId(src) && photoId(src) === photoId(after.images[index].src))
  const remaining = after.links.slice()
  const missingLinks = before.links.filter(({ href, label }) => {
    const match = remaining.findIndex(link => link.href === href && link.label === label)
    if (match === -1) return true
    remaining.splice(match, 1)
    return false
  }).map(link => link.href)
  const ok = textEqual && structureEqual && videosEqual && formulasEqual && endnotesEqual && imagesInOrder && !missingLinks.length && !remaining.length
  return { ok, textEqual, structureEqual, imagesInOrder, invalidImages, videosEqual, formulasEqual, endnotesEqual, missingLinks,
    unexpectedLinks: remaining.map(link => link.href), expected: before.stats, actual: after.stats }
}

/**
 * Display submitted or read-back content in a local page with the original inline styles.
 * @param article Title, body HTML and source URL.
 * @returns A UTF-8 HTML document with a phone-width article column.
 */
export function previewArticle({ title, html, url }) {
  const content = render(body(html).root, { url, mode: 'preview' })
  const original = absolute(url)
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><style>body{max-width:390px;margin:0 auto;padding:18px;font-family:system-ui,sans-serif}h1{font-size:21px}img{max-width:100%}a{color:#0057B8}</style>
<body><h1>${escape(title)}</h1>${content}${original ? `<p><a href="${escape(original)}">阅读原文</a></p>` : ''}</body></html>`
}
