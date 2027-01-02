/** Draft-only policy shared by Typert callers and y8. */
import { rejectContent, WeChatError } from '../errors.mjs'
import { articleStats, verifyArticle } from './article.mjs'
import { revision } from './files.mjs'

function conflict(message) {
  throw new WeChatError(message, 'WECHAT_CONFLICT')
}

/**
 * Read one page of draft or published titles without exposing raw API responses.
 * @param fetchPage Publisher list or published operation.
 * @param options Offset, size and optional title substring.
 * @returns Matching articles and the next WeChat offset.
 */
export async function page(fetchPage, { offset = 0, count = 20, query = '' }) {
  const result = await fetchPage({ offset, count })
  const records = result.item ?? []
  const items = records.flatMap(record => record.content.news_item.map((item, index) => ({
    ...(record.media_id ? { mediaId: record.media_id } : { articleId: record.article_id ?? null, url: item.url ?? null }),
    index, title: item.title, source: item.content_source_url ?? null, updated: record.update_time ?? null,
  }))).filter(item => item.title.includes(query))
  const next = offset + records.length
  const more = result.total_count == null ? records.length === count : next < result.total_count
  if (more && !records.length) rejectContent('微信未返回完整的草稿记录，请先在后台核对。')
  return { items, nextOffset: more ? next : null }
}

function canonical(url) {
  const parsed = URL.parse(url)
  if (!parsed) return ''
  parsed.hash = ''
  return parsed.href
}

/**
 * Refuse a second draft for an existing title or source even on later pages.
 * @param publisher Account reader.
 * @param info Prepared article metadata.
 */
export async function checkNew(publisher, info) {
  let offset = 0
  while (offset !== null) {
    const result = await page(publisher.list, { offset })
    const match = result.items.find(item => item.title.trim() === info.title.trim() || (info.url && canonical(item.source) === canonical(info.url)))
    if (match) conflict('已找到相同标题或原文的草稿，请先核对并复用 ' + match.mediaId)
    offset = result.nextOffset
  }
}

/**
 * Reject ambiguous targets before comparing or replacing a single article.
 * @param draft WeChat draft/get response.
 * @returns Single news item.
 */
export function single(draft) {
  if (draft.news_item.length !== 1) rejectContent('多图文草稿请在微信编辑器中逐篇处理。')
  const [item] = draft.news_item
  if (item.article_type && item.article_type !== 'news') rejectContent('请在微信编辑器中处理非图文草稿。')
  return item
}

/**
 * Return only review metadata and a revision that covers the complete remote draft.
 * @param mediaId Draft identifier.
 * @param draft Single-article response.
 * @returns Metadata for an explicit edit or review.
 */
export function summary(mediaId, draft) {
  const item = single(draft)
  return { mediaId, revision: revision(draft), title: item.title, author: item.author ?? null, digest: item.digest ?? null,
    source: item.content_source_url ?? null, coverId: item.thumb_media_id ?? null, comments: item.need_open_comment ?? null,
    fansOnly: item.only_fans_can_comment ?? null, updated: draft.update_time ?? null,
    stats: articleStats(item.content) }
}

/**
 * Build an explicit API draft, retaining comments, byline, cover and summary on edits.
 * @param edition Prepared content with original media order.
 * @param request Draft arguments including optional overrides.
 * @param previous Optional draft/get response.
 * @returns Article for the wechat-publisher adapter.
 */
export function submission(edition, request, previous) {
  const { info, html } = edition
  const existing = previous && single(previous)
  if (previous && revision(previous) !== request.revision) conflict('微信草稿已变更，请重新读取并核对。')
  if (existing && existing.title !== info.title && (!info.url || canonical(existing.content_source_url) !== canonical(info.url))) {
    conflict('草稿标题和原文地址均不匹配，请在后台确认目标。')
  }
  if (!info.imagesReady) rejectContent('图片未全部转存，请先执行 wechat assets upload。')
  if (info.stats.videos || (existing && articleStats(existing.content).videos)) {
    rejectContent('涉及原生视频，请用 Ego Browser 在微信编辑器中插入或保留素材并核对位置。')
  }
  const cover = request.coverId ?? info.coverId ?? existing?.thumb_media_id
  if (!cover) rejectContent('请先上传封面或指定 coverId。')
  return { title: info.title, author: request.author ?? existing?.author ?? '', digest: request.digest ?? existing?.digest ?? '',
    thumb_media_id: cover, content: html, content_source_url: info.url, need_open_comment: existing?.need_open_comment ?? 0,
    only_fans_can_comment: existing?.only_fans_can_comment ?? 0 }
}

/**
 * Compare a fresh remote read with the requested edition. A saved draft can still fail review.
 * @param edition Local expected body and metadata.
 * @param mediaId WeChat draft identifier.
 * @param draft Fresh API read.
 * @param expected Optional submitted metadata.
 * @returns Saved state, content checks and separate phone preview status.
 */
export function review(edition, mediaId, draft, expected) {
  const item = single(draft)
  const check = verifyArticle(edition.html, item.content)
  const fields = expected ?? { title: edition.info.title, content_source_url: edition.info.url,
    ...(edition.info.coverId && { thumb_media_id: edition.info.coverId }) }
  const changed = Object.keys(fields).filter(key => key !== 'content' && (fields[key] ?? '') !== (item[key] ?? ''))
  const hasCover = Boolean(item.thumb_media_id)
  return { ...summary(mediaId, draft), saved: true, verified: check.ok && !changed.length && hasCover,
    hasCover, changed, check, phonePreview: 'unchecked' }
}
