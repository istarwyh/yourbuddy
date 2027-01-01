/** Exercise draft ownership and review against an isolated publisher and simulated WeChat pages. */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { HarnessError, WeChatError } from '../source-fixture.mjs'

const { checkNew, page, review, submission, summary } = await import('./drafts.mjs')

const url = 'https://example.org/posts/intro'
const link = 'https://mp.weixin.qq.com/s/old'
const first = '<img src="https://mmbiz.qpic.cn/first/0">'
const last = '<img src="https://mmbiz.qpic.cn/last/0">'
const info = { title: '新标题', url, imagesReady: true, stats: { videos: 0 } }
const edition = { info, html: '<p>参考<a href="' + link + '">前文</a></p>' + first + last }
const item = { title: '旧标题', content_source_url: url + '#intro', content: '<p>旧正文</p>',
  author: '晓灰', digest: '摘要', thumb_media_id: 'cover', need_open_comment: 1, only_fans_can_comment: 1 }
const previous = { news_item: [item], update_time: 1 }
const request = { mediaId: 'draft', revision: summary('draft', previous).revision }

test('a lost add response is reconciled by source on the next page without a second add', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'y8-drafts-'))
  const env = process.env
  process.env = { WECHAT_PUBLISHER_DATA_DIR: dir, WECHAT_APP_ID: 'fixture', WECHAT_APP_SECRET: 'fixture' }
  t.after(() => {
    process.env = env
    rmSync(dir, { recursive: true, force: true })
  })
  const records = [{ media_id: 'group', content: { news_item: [{ title: '甲' }, { title: '乙' }] } }]
  const offsets = []
  let adds = 0
  t.mock.method(globalThis, 'fetch', async (input, { body }) => {
    const path = new URL(input).pathname
    if (path === '/cgi-bin/token') return Response.json({ access_token: 'fixture', expires_in: 7200 })
    const data = JSON.parse(body)
    if (path === '/cgi-bin/draft/batchget') {
      offsets.push(data.offset)
      return Response.json({ total_count: records.length, item: records.slice(data.offset, data.offset + 1) })
    }
    assert.equal(path, '/cgi-bin/draft/add')
    adds++
    records.push({ media_id: 'saved', content: { news_item: data.articles } })
    throw new Error('Response lost after save')
  })
  const { createPublisher } = await import('./publisher.mjs')
  const publisher = createPublisher()
  async function create(article) {
    await checkNew(publisher, article.info)
    return publisher.create(submission(article, { coverId: 'cover' }))
  }
  await assert.rejects(create(edition), { code: 'WECHAT_ERROR', message: /核对草稿箱/ })
  await assert.rejects(create({ ...edition, info: { ...info, title: '修订', url: url + '#new' } }),
    { code: 'WECHAT_CONFLICT', message: /saved/ })
  assert.equal(adds, 1)
  assert.deepEqual(offsets, [0, 0, 1])
})

test('published lookup filters articles but advances by record and stops on incomplete results', async () => {
  const news = [{ title: '甲' }, { title: '新标题', url: link, content_source_url: url }]
  const fetchPage = async () => ({ total_count: 4, item: [{ article_id: 'old', update_time: 2, content: { news_item: news } }] })
  assert.deepEqual(await page(fetchPage, { offset: 2, query: '新' }), {
    items: [{ articleId: 'old', index: 1, updated: 2, title: '新标题', source: url, url: link }], nextOffset: 3,
  })
  await assert.rejects(page(async () => ({ total_count: 1, item: [] }), {}), { code: 'WECHAT_CONTENT' })
})

test('a replacement requires the same target, complete media and an unchanged single-article draft', () => {
  const reject = (article, draft, code, message, args = request) =>
    assert.throws(() => submission(article, args, draft), error => {
      assert.ok(error instanceof HarnessError && error instanceof WeChatError)
      assert.equal(error.name, 'WeChatError')
      assert.equal(error.code, code)
      assert.match(error.message, message)
      return true
    })
  reject(edition, { ...previous, news_item: [{ ...item, digest: '已改' }] }, 'WECHAT_CONFLICT', /变更/)
  reject(edition, { news_item: [item, item] }, 'WECHAT_CONTENT', /多图文/)
  reject(edition, { news_item: [{ ...item, article_type: 'newspic' }] }, 'WECHAT_CONTENT', /非图文/)
  reject({ ...edition, info: { ...info, url: url + '/different' } }, previous, 'WECHAT_CONFLICT', /不匹配/)
  reject({ ...edition, info: { ...info, imagesReady: false } }, previous, 'WECHAT_CONTENT', /图片/)
  reject({ ...edition, info: { ...info, stats: { videos: 1 } } }, previous, 'WECHAT_CONTENT', /视频/)
  const video = { news_item: [{ ...item, content: '<iframe class="video_iframe" data-vid="old"></iframe>' }] }
  reject(edition, video, 'WECHAT_CONTENT', /视频/, summary('draft', video))
  reject(edition, undefined, 'WECHAT_CONTENT', /封面/, {})
})

test('review separates a saved draft from a successful read-back and a phone preview', () => {
  const article = submission(edition, request, previous)
  assert.deepEqual(article, { ...item, title: info.title, content: edition.html, content_source_url: url })
  const ok = review(edition, 'draft', { news_item: [article] }, article)
  assert.equal(ok.verified, true)
  assert.equal(ok.phonePreview, 'unchecked')
  const changed = { ...article, author: '其他', content: '<p>参考前文</p>' + last + first }
  const result = review(edition, 'draft', { news_item: [changed] }, article)
  assert.equal(result.saved, true)
  assert.equal(result.verified, false)
  assert.deepEqual(result.changed, ['author'])
  assert.equal(result.check.textEqual, true)
  assert.equal(result.check.imagesInOrder, false)
  assert.deepEqual(result.check.missingLinks, [link])
  const noCover = review(edition, 'draft', { news_item: [{ ...article, thumb_media_id: '' }] })
  assert.equal(noCover.hasCover, false)
  assert.equal(noCover.verified, false)
})
