/** Local article editions, WeChat backups and conversion of original images on macOS. */
import { execFile } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { rejectContent } from '../errors.mjs'
import { articleStats, formatArticle, isWeChatImage, previewArticle } from './article.mjs'

const run = promisify(execFile)

/**
 * Identify the exact article edition or remote revision.
 * @param value JSON from the editor or publisher.
 * @returns Opaque, path-safe ID.
 */
export function revision(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

async function save(path, text) {
  const temp = path + '.' + randomUUID()
  await writeFile(temp, text, { mode: 0o600 })
  await rename(temp, path)
}

/**
 * Store immutable editions. Uploading gives a new ID, leaving the previewed source intact.
 * @param root Per-profile WeChat directory.
 * @param article Parsed source with formatting choices.
 * @param assets Ordered images and optional cover from the publisher.
 * @returns Paths and counts for this edition.
 */
export async function store(root, article, assets = {}) {
  const html = formatArticle(article, assets)
  const id = revision({ article, assets, html })
  const directory = join(root, id)
  const body = join(directory, 'body.html')
  const preview = join(directory, 'preview.html')
  const ready = (assets.imageUrls ?? article.images.map(image => image.src)).every(isWeChatImage)
  const info = { id, title: article.title, url: article.url, sourceStats: article.stats, stats: articleStats(html), body, preview,
    externalLinks: article.externalLinks ?? 'inline', imagesReady: ready, coverId: assets.coverId ?? null, phonePreview: 'unchecked' }
  await mkdir(directory, { recursive: true, mode: 0o700 })
  await save(body, html)
  await save(preview, previewArticle({ ...article, html }))
  await save(join(directory, 'edition.json'), JSON.stringify({ article, assets, info, html }))
  return info
}

/**
 * Load the exact saved HTML instead of formatting it again on a later release.
 * @param root WeChat directory.
 * @param id Edition ID from prepare or upload.
 * @returns Stored source, body, assets and paths.
 */
export async function load(root, id) {
  try {
    const edition = JSON.parse(await readFile(join(root, id, 'edition.json'), 'utf8'))
    if (!edition.info.externalLinks) {
      edition.info.externalLinks = 'inline'
      edition.info.stats = articleStats(edition.html)
    }
    return edition
  } catch (error) {
    if (error.code === 'ENOENT') rejectContent('找不到这个本地版本，请核对 article prepare 或 assets upload 返回的 id。', error)
    throw error
  }
}

/**
 * Preserve the complete pre-edit response and a directly usable HTML body.
 * @param root WeChat directory.
 * @param mediaId Draft identifier.
 * @param draft Single-article response.
 * @returns JSON and HTML backup paths.
 */
export async function backup(root, mediaId, draft) {
  const directory = join(root, 'backups', revision({ mediaId, draft }))
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const json = join(directory, 'draft.json')
  const body = join(directory, 'body.html')
  await save(json, JSON.stringify({ mediaId, draft }))
  await save(body, draft.news_item[0].content)
  return { json, body }
}

/**
 * Fetch public blog content or original image bytes with the command's lifetime.
 * @param url Original HTTP(S) resource.
 * @param signal Gateway request lifetime.
 * @returns Response for a successful request.
 */
export async function download(url, signal) {
  const unavailable = '无法读取原文或图片。可用 Ego Browser 获取正文 HTML 后通过 --stdin 传入，并检查原图地址。'
  try {
    const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) })
    if (response.ok) return response
    await response.body?.cancel()
  } catch (error) {
    signal.throwIfAborted()
    if (error.name === 'TimeoutError') rejectContent('读取资源超时。请核对网络或用 --stdin 传入已提取的正文。', error)
    rejectContent(unavailable, error)
  }
  rejectContent(unavailable)
}

async function imageFile(directory, url, signal) {
  const response = await download(url, signal)
  const bytes = Buffer.from(await response.arrayBuffer())
  const type = response.headers.get('content-type')?.split(';')[0]
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif' }[type]
  const path = join(directory, 'image.' + (ext ?? 'original'))
  await writeFile(path, bytes)
  if (ext) return path
  const file = join(directory, 'converted.jpg')
  try {
    await run('/usr/bin/sips', ['-s', 'format', 'jpeg', path, '--out', file], { signal })
  } catch (error) {
    signal.throwIfAborted()
    if (error.code === 'ENOENT') rejectContent('本机未找到 sips，请先将原图转换为 JPEG 或 PNG。', error)
    rejectContent('无法转换图片。请提供 JPEG、PNG 或 GIF，或在 macOS 上使用 sips 支持的格式。', error)
  }
  return file
}

/**
 * Upload every image in order, reusing CDN URLs and the publisher's content cache.
 * @param edition Previously saved article.
 * @param coverUrl Optional cover to upload as permanent media.
 * @param publisher Publisher for the current operation.
 * @param signal Gateway request lifetime.
 * @returns Ordered CDN image URLs and optional cover media ID.
 */
export async function upload(edition, coverUrl, publisher, signal) {
  const directory = await mkdtemp(join(tmpdir(), 'y8-wechat-'))
  try {
    const imageUrls = []
    for (const src of edition.assets.imageUrls ?? edition.article.images.map(image => image.src)) {
      signal.throwIfAborted()
      const url = isWeChatImage(src) ? src : await publisher.uploadImage(await imageFile(directory, src, signal))
      if (!isWeChatImage(url)) rejectContent('正文图片未获得微信 CDN 地址。')
      imageUrls.push(url)
    }
    const assets = { ...edition.assets, imageUrls }
    if (coverUrl) assets.coverId = (await publisher.uploadCover(await imageFile(directory, coverUrl, signal))).media_id
    return assets
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
