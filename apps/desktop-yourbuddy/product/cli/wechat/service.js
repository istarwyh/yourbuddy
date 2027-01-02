/** Desktop WeChat service. The CLI reads its metadata from the Host's Typert descriptors. */
import { join } from 'node:path'
import { bindTypertRemote, Remote } from '@deepseek-ai/dsh-typert-protocol'
import { z } from 'zod'
import { rejectContent } from '../errors.mjs'
import { isWeChatImage, prepareArticle, verifyArticle } from './article.mjs'
import { checkNew, page, review, submission, summary } from './drafts.mjs'
import { backup, download, load, store, upload } from './files.mjs'
import { parseMarkdownFile, markdownToWechatHtml } from '../../../../desktop-tauri/product/oil-creator/skills/wechat-publisher/wechat-publisher.mjs'
import { createPublisher } from './publisher.mjs'

export const name = 'yourbuddy-wechat'
const namespace = 'yourbuddyWeChat'
const pkg = 'dsh-yourbuddy-workbench-client/wechat'
const text = z.string().trim().min(1)
const id = z.string().regex(/^[a-f0-9]{64}$/)
const url = z.url({ protocol: /^https?$/ })
const record = { mediaId: text }
const paging = { query: text.optional(), offset: z.int().nonnegative().optional(), count: z.int().min(1).max(20).optional() }
const edits = { id, author: text.optional(), digest: text.optional(), coverId: text.optional() }

function endpoint(method, id, effect, description, fields, stdin) {
  const type = pkg + '#' + method
  const codec = (suffix, schema) => ({ mode: 'strict', typeSymbol: type + suffix, schema, create: () => schema })
  return {
    id: pkg + '#' + namespace + '/' + method, service: namespace, namespace, method,
    invocation: { kind: 'direct' }, cancellation: { parameter: 'signal' },
    parameters: [{ name: 'request', wire: 'request', source: 'json', codec: codec('Request', z.strictObject(fields)) }],
    result: codec('Result', z.json()),
    sourceLocation: { file: 'cli/wechat/service.js', line: 1, column: 1 },
    product: { id, effect, description, ...(stdin && { stdin }) },
  }
}

// Each request codec is also the source of CLI flags and usage.
const invocations = [
  endpoint('prepare', 'wechat.article.prepare', 'write', 'Save a local edition and mobile preview from stdin or a public URL. Map verified WeChat articles with links. Other links use numbered endnotes by default.', {
    url, title: text.optional(), html: text.optional(), highlights: z.array(text).optional(),
    links: z.record(text, z.url({ protocol: /^https$/, hostname: /^mp\.weixin\.qq\.com$/ })).optional(),
    externalLinks: z.enum(['endnotes', 'inline']).optional(), imageUrls: z.array(url).optional(),
  }, 'html'),
  endpoint('reviseEdition', 'wechat.article.edit', 'write', 'Save edited HTML as a new local edition. Preserve unchanged assets.', { id, title: text, html: text }, 'html'),
  endpoint('edition', 'wechat.article.get', 'read', 'Locate the saved HTML and preview for an edition.', { id }),
  endpoint('compare', 'wechat.article.verify', 'read', 'Compare an edition with saved body HTML on stdin, entirely offline.', { id, html: text }, 'html'),
  endpoint('assets', 'wechat.assets.upload', 'write', 'Upload body images and optional cover, returning a new edition ID.', { id, coverUrl: url.optional() }),
  endpoint('published', 'wechat.published.search', 'read', 'Search one page of published titles for verified WeChat links.', paging),
  endpoint('drafts', 'wechat.draft.list', 'read', 'Search a page of WeChat drafts. Continue with nextOffset.', paging),
  endpoint('draft', 'wechat.draft.get', 'read', 'Read one WeChat draft and its revision before editing.', record),
  endpoint('snapshot', 'wechat.draft.backup', 'write', 'Keep a local copy of the original draft and body before editor changes.', record),
  endpoint('create', 'wechat.draft.create', 'write', 'Create a single API draft after checking for duplicates. Read it back without publishing.', edits),
  endpoint('update', 'wechat.draft.update', 'replace', 'Back up, replace and read back one unchanged API draft.', { ...edits, ...record, revision: id }),
  endpoint('verify', 'wechat.draft.verify', 'read', 'Read back the saved draft and compare it with the local edition.', { id, ...record }),
]

class WeChat {
  constructor(root) {
    this.root = root
    this.typertRemote = bindTypertRemote(this, namespace)
    this.writing = false
  }

  @Remote async prepare(request, signal) {
    const html = request.html ?? await (await download(request.url, signal)).text()
    const article = prepareArticle({ ...request, html })
    if (Object.values(article.links).some(link => !/^\/s(?:\/|$)/.test(new URL(link).pathname))) {
      rejectContent('请使用已核对的公众号文章链接。')
    }
    if (!article.title || !article.stats.characters) rejectContent('未识别到标题或正文，请传入正文 HTML 和 --title。')
    const { imageUrls } = request
    if (imageUrls && (imageUrls.length !== article.images.length || !imageUrls.every(isWeChatImage))) {
      rejectContent('请按原文顺序提供每一张图片的微信 CDN 地址。')
    }
    return store(this.root, article, imageUrls ? { imageUrls } : {})
  }

  async openEdition({ id }) {
    const { article, html } = await load(this.root, id)
    return { id, title: article.title, html: article.html, preview: html }
  }

  @Remote async reviseEdition({ id, title, html }, signal) {
    const previous = await load(this.root, id)
    const article = prepareArticle({ ...previous.article, title, html })
    if (!article.stats.characters) rejectContent('请提供正文。')
    const unchanged = JSON.stringify(previous.article.images) === JSON.stringify(article.images)
    signal.throwIfAborted()
    const info = await store(this.root, article, unchanged ? previous.assets : { coverId: previous.assets.coverId })
    return this.openEdition(info)
  }

  async prepareLibraryDraft(file, thumb, signal) {
    const { body, images, title, summary } = parseMarkdownFile(file)
    if (!thumb) rejectContent('请先选择封面。')
    const publisher = createPublisher({ signal })
    const urls = []
    for (const image of images) {
      signal.throwIfAborted()
      const src = image.isRemote ? image.path : await publisher.uploadImage(image.path)
      if (!URL.parse(src)) rejectContent('请检查配图地址。')
      urls.push(src.replaceAll('&', '&amp;').replaceAll('"', '&quot;'))
    }
    const html = markdownToWechatHtml(body).replace(/%%IMG_(\d+)%%/gu, (_, index) => '<img src="' + urls[index] + '">')
    const article = prepareArticle({ html, title, url: '' })
    if (!article.stats.characters || article.images.length !== images.length) rejectContent('请核对正文和图片数量。')
    const assets = await upload({ article, assets: {} }, undefined, publisher, signal)
    assets.coverId = (await publisher.uploadCover(thumb)).media_id
    const { id } = await store(this.root, article, assets)
    return { ...await this.create({ id, digest: summary }, signal), editionId: id }
  }

  @Remote async edition({ id }) {
    return (await load(this.root, id)).info
  }

  @Remote async compare({ id, html }) {
    return verifyArticle((await load(this.root, id)).html, html)
  }

  @Remote async assets({ id, coverUrl }, signal) {
    const edition = await load(this.root, id)
    const assets = await upload(edition, coverUrl, createPublisher({ signal }), signal)
    return store(this.root, edition.article, assets)
  }

  @Remote published(request, signal) {
    return page(createPublisher({ signal }).published, request)
  }

  @Remote drafts(request, signal) {
    return page(createPublisher({ signal }).list, request)
  }

  @Remote async draft({ mediaId }, signal) {
    return summary(mediaId, await createPublisher({ signal }).get(mediaId))
  }

  @Remote async snapshot({ mediaId }, signal) {
    const draft = await createPublisher({ signal }).get(mediaId)
    return { ...summary(mediaId, draft), backup: await backup(this.root, mediaId, draft) }
  }

  @Remote async verify({ id, mediaId }, signal) {
    const edition = await load(this.root, id)
    return review(edition, mediaId, await createPublisher({ signal }).get(mediaId))
  }

  @Remote async create(request, signal) {
    return this.write(async () => {
      const edition = await load(this.root, request.id)
      const article = submission(edition, request)
      const publisher = createPublisher({ signal })
      await checkNew(publisher, edition.info)
      const mediaId = await publisher.create(article)
      return readBack(publisher, mediaId, edition, article)
    })
  }

  @Remote async update(request, signal) {
    return this.write(async () => {
      const { id, mediaId } = request
      const edition = await load(this.root, id)
      const publisher = createPublisher({ signal })
      const previous = await publisher.get(mediaId)
      const article = submission(edition, request, previous)
      const original = await backup(this.root, mediaId, previous)
      await publisher.update(mediaId, article)
      return { ...await readBack(publisher, mediaId, edition, article), backup: original }
    })
  }

  async write(operation) {
    if (this.writing) rejectContent('正在保存另一份微信草稿，请稍后重新核对草稿列表。')
    this.writing = true
    try {
      return await operation()
    } finally {
      this.writing = false
    }
  }
}

// A successful write must remain visible even if the separate read fails.
async function readBack(publisher, mediaId, edition, article) {
  try {
    return review(edition, mediaId, await publisher.get(mediaId), article)
  } catch (error) {
    return { mediaId, saved: true, verified: false, phonePreview: 'unchecked',
      readError: error.code ?? 'WECHAT_ERROR', ...(error.wechatCode && { wechatCode: error.wechatCode }),
      next: 'wechat.draft.verify' }
  }
}

/**
 * Bind the Desktop account's draft service and its strict Typert methods to the workbench scope.
 * @param ctx Active Desktop Host.
 */
export function apply(ctx) {
  ctx.provide(namespace, new WeChat(join(process.env.DSH_HOME, 'wechat')))
}

export const TYPERT = {
  package: pkg, face: 'host', schemas: [], model: { services: [], events: [], objects: [] }, invocations,
}
