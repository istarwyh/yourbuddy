/** Exercise the bundled publisher with local fixture credentials and an intercepted WeChat transport. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { dispatch, HarnessError, WeChatError } from '../source-fixture.mjs'

test('the Host returns WeChat error identity and API status while keeping the cause private', async t => {
  const id = 'wechat.published.search'
  const schema = { toJSONSchema: () => ({ type: 'object', properties: {} }), safeParse: data => ({ success: true, data }) }
  const endpoint = { service: 'yourbuddyWeChat', namespace: 'yourbuddyWeChat', method: 'published',
    invocation: { kind: 'direct' }, product: { id, description: 'Read titles.', effect: 'read' }, parameters: [{ wire: 'request', codec: { schema } }] }
  const failure = new WeChatError('请使用公众号后台。', 'WECHAT_ERROR', { cause: new Error('private'), wechatCode: 48001 })
  const ctx = {
    agents: { list: () => [] }, get: key => key === endpoint.service,
    typert: { local: { list: () => [endpoint] } },
    typertGateway: { invoke() { throw failure } },
  }
  const response = await dispatch(ctx, {}, 'read', undefined, { op: 'invoke', id, args: {} }, t.signal)
  assert.deepEqual(response, {
    ok: false, error: { name: 'WeChatError', code: 'WECHAT_ERROR', message: '请使用公众号后台。', wechatCode: 48001 },
  })
})

test('y8 shares publisher caches, reads draft and published sources, and bounds writes to a single draft', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'y8-wechat-'))
  const env = process.env
  process.env = { ...env, WECHAT_PUBLISHER_DATA_DIR: dir, WECHAT_APP_ID: '', WECHAT_APP_SECRET: '', WECHAT_API_PROXY: '' }
  t.after(() => {
    process.env = env
    rmSync(dir, { recursive: true, force: true })
  })

  let account = 'fixture-id'
  let token = 'fixture-token'
  const calls = []
  const replies = []
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input)
    assert.equal(url.origin, 'https://api.weixin.qq.com')
    assert.ok(options.signal instanceof AbortSignal)
    const body = options.body
    calls.push([url.pathname, body instanceof FormData ? body.get('media').name : body && JSON.parse(body)])
    if (url.pathname === '/cgi-bin/token') {
      assert.equal(url.searchParams.get('appid'), account)
      assert.equal(url.searchParams.get('secret'), 'fixture-secret')
    } else assert.equal(url.searchParams.get('access_token'), token)
    if (url.pathname === '/cgi-bin/material/add_material') assert.equal(url.searchParams.get('type'), 'image')
    const reply = replies.shift()
    return typeof reply === 'function' ? reply(options.signal) : Response.json(reply)
  })

  const { createPublisher } = await import('./publisher.mjs')
  const publisher = createPublisher()
  assert.deepEqual(Object.keys(publisher).sort(), ['create', 'get', 'list', 'published', 'update', 'uploadCover', 'uploadImage'])
  await assert.rejects(publisher.list(), { code: 'WECHAT_ERROR', message: /WECHAT_APP_ID/ })
  assert.equal(calls.length, 0)
  const configure = () => writeFileSync(join(dir, 'config.json'), JSON.stringify({ appId: account, appSecret: 'fixture-secret' }))
  configure()
  // Pre-account cache records must never select the target for a new draft.
  writeFileSync(join(dir, 'token.json'), JSON.stringify({ accessToken: 'unknown', expiresAt: Date.now() + 7200000 }))
  const digest = createHash('sha256').update('fixture').digest('hex')
  writeFileSync(join(dir, 'upload-cache.json'), JSON.stringify({
    ['cover:' + digest]: { media_id: 'unknown', url: 'https://mmbiz.example.org/unknown', ts: Date.now() },
  }))

  replies.push({ errcode: 40164, errmsg: 'fixture-secret' })
  await assert.rejects(publisher.list(), { code: 'WECHAT_ERROR', message: /^(?!.*fixture-secret).*40164.*IP/ })
  assert.equal(calls.length, 1)
  const article = { title: '原文', content_source_url: 'https://example.org/article', content: '<p>正文</p>' }
  const draft = { news_item: [article] }
  const drafts = { item: [{ media_id: 'draft', content: draft }] }
  const published = { item: [{ article_id: 'published', content: draft }] }
  const file = join(dir, 'figure.png')
  writeFileSync(file, 'fixture')
  replies.push(
    { access_token: 'fixture-token', expires_in: 7200 }, drafts, published, draft,
    { url: 'http://mmbiz.example.org/image' }, { media_id: 'cover', url: 'https://mmbiz.example.org/cover' },
    { media_id: 'draft' }, { errcode: 0 },
  )
  assert.deepEqual(await publisher.list(), drafts)
  assert.deepEqual(await publisher.published({ offset: 5, count: 10 }), published)
  assert.deepEqual(await publisher.get('draft'), draft)
  for (const client of [publisher, createPublisher()]) {
    assert.equal(await client.uploadImage(file), 'https://mmbiz.example.org/image')
    assert.deepEqual(await client.uploadCover(file), { media_id: 'cover', url: 'https://mmbiz.example.org/cover' })
  }
  assert.equal(await publisher.create(article), 'draft')
  assert.equal(await publisher.update('draft', article), undefined)
  assert.deepEqual(calls, [
    ['/cgi-bin/token', undefined], ['/cgi-bin/token', undefined],
    ['/cgi-bin/draft/batchget', { offset: 0, count: 20, no_content: 1 }],
    ['/cgi-bin/freepublish/batchget', { offset: 5, count: 10, no_content: 1 }],
    ['/cgi-bin/draft/get', { media_id: 'draft' }],
    ['/cgi-bin/media/uploadimg', 'figure.png'], ['/cgi-bin/material/add_material', 'figure.png'],
    ['/cgi-bin/draft/add', { articles: [article] }],
    ['/cgi-bin/draft/update', { media_id: 'draft', index: 0, articles: article }],
  ])
  assert.equal(existsSync(join(dir, 'drafts.db')), false)

  replies.push(
    { errcode: 48001, errmsg: 'fixture-secret' },
    () => { throw new Error('https://example.org/?access_token=fixture-token') },
    signal => new Promise((resolve, reject) => {
      const fallback = setTimeout(() => resolve(Response.json({ media_id: 'too-late' })), 1000)
      signal.addEventListener('abort', () => {
        clearTimeout(fallback)
        reject(signal.reason)
      })
    }),
  )
  await assert.rejects(publisher.update('draft', article), error => {
    assert.ok(error instanceof HarnessError && error instanceof WeChatError)
    assert.equal(error.name, 'WeChatError')
    assert.equal(error.code, 'WECHAT_ERROR')
    assert.equal(error.wechatCode, 48001)
    assert.equal(error.cause.wechatCode, 48001)
    assert.match(error.message, /^(?!.*fixture-secret).*48001.*权限/)
    return true
  })
  await assert.rejects(publisher.create(article), error => {
    assert.equal(error.code, 'WECHAT_ERROR')
    assert.equal(error.wechatCode, undefined)
    assert.match(error.message, /网络.*核对草稿箱/)
    assert.doesNotMatch(error.message + JSON.stringify(error), /fixture-secret|fixture-token|access_token/)
    return true
  })
  await assert.rejects(createPublisher({ timeoutMs: 5 }).create(article), { code: 'WECHAT_ERROR', message: /超时.*核对草稿箱/ })
  await assert.rejects(createPublisher({ signal: AbortSignal.abort() }).create(article), { code: 'WECHAT_ERROR', message: /取消/ })
  replies.push({})
  await assert.rejects(publisher.create(article), { code: 'WECHAT_ERROR', message: /不完整.*核对草稿箱/ })
  assert.equal(calls.length, 13)

  account = 'second-id'
  token = 'second-token'
  configure()
  const secondCover = { media_id: 'second-cover', url: 'https://mmbiz.example.org/second-cover' }
  replies.push({ access_token: token, expires_in: 7200 }, { url: 'https://mmbiz.example.org/second' }, secondCover, { media_id: 'second-draft' })
  for (const client of [publisher, createPublisher()]) {
    assert.equal(await client.uploadImage(file), 'https://mmbiz.example.org/second')
    assert.deepEqual(await client.uploadCover(file), secondCover)
  }
  assert.equal(await publisher.create(article), 'second-draft')
  assert.deepEqual(calls.slice(13).map(([path]) => path), [
    '/cgi-bin/token', '/cgi-bin/media/uploadimg', '/cgi-bin/material/add_material', '/cgi-bin/draft/add',
  ])
  assert.equal(replies.length, 0)
})
