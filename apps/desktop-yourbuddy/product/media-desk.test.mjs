import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import { prepareMediaDesk } from './media-desk.mjs'

test('Media Desk streams bundled and uploaded media and reopens a scheduled draft', async () => {
  const temp = mkdtempSync(join(tmpdir(), 'yourbuddy-media-test-'))
  const packageDir = join(temp, 'package')
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = join(temp, 'dsh-home')
  try {
    prepareMediaDesk(packageDir)
    const { default: plugin } = await import(pathToFileURL(join(packageDir, 'src/host.js')))
    let route
    const context = {
      connection: { fetch: { register: registration => { route = registration } } },
      effect: action => action(),
      get() {},
    }
    plugin.apply(context)
    assert.equal(route.path, '/api/media-desk')
    assert.equal(route.requestBody, 'streaming')
    assert.deepEqual(route.methods, ['GET', 'HEAD', 'POST'])
    const request = (resource, init) => route.fetch(new Request(`http://localhost${route.path}?resource=${resource}`, init))

    const initial = await request('state')
    assert.equal(initial.status, 200)
    const samples = (await initial.json()).state.items
    const bundledVideo = samples.find(item => item.media?.src.endsWith('.mp4')).media.src
    const bundledResource = new URL(bundledVideo, 'http://localhost').searchParams.get('resource')
    const range = await request(bundledResource, { headers: { range: 'bytes=0-15' } })
    assert.equal(range.status, 206)
    assert.equal((await range.arrayBuffer()).byteLength, 16)
    const head = await request(bundledResource, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.ok(Number(head.headers.get('content-length')) > 16)
    assert.equal(head.body, null)

    const original = readFileSync(join(packageDir, 'assets/aurora.jpg'))
    const uploaded = await request('upload', {
      method: 'POST',
      headers: { 'content-type': 'image/jpeg' },
      body: original,
    })
    assert.equal(uploaded.status, 200)
    const { src } = await uploaded.json()
    const schedule = '2027-01-01T10:00:00.000Z'
    const title = 'YourBuddy offline fixture'
    const add = await request('ops', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ops: [{ op: 'add_item', kind: 'image', title, body: 'Draft script', scheduledAt: schedule, media: { src } }],
      }),
    })
    assert.equal(add.status, 200)
    const item = (await add.json()).state.items[0]
    assert.equal(item.title, title)
    assert.equal(item.scheduledAt, schedule)
    assert.equal(item.media.src, src)

    plugin.apply(context)
    const reopened = await request('state')
    assert.equal((await reopened.json()).state.items[0].title, title)
    const uploadResource = new URL(src, 'http://localhost').searchParams.get('resource')
    assert.deepEqual(Buffer.from(await (await request(uploadResource)).arrayBuffer()), original)

    // A completed article fixture keeps the real editor and export path independent of model credentials.
    const { Store } = await import(pathToFileURL(join(packageDir, 'src/store.js')))
    const store = new Store()
    await store.mutate('Fixture article', state => {
      state.items[0].production = {
        title, status: 'done', format: 'article', article: 'Original draft',
        cover: { src }, images: [{ src, caption: 'Offline photo' }], shots: [],
      }
      return state
    })
    const post = (resource, value) => request(resource, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-media-desk-lang': 'en' },
      body: JSON.stringify(value),
    })
    const exportDir = join(temp, 'export')
    assert.equal((await post('settings', { exportDir })).status, 200)
    const edit = await post('ops', { ops: [{ op: 'update_production', id: item.id, article: 'Updated local article' }] })
    assert.equal(edit.status, 200)
    const exported = await post('produce/save', { id: item.id })
    assert.equal(exported.status, 200)
    const folder = join(exportDir, title)
    assert.match(readFileSync(join(folder, 'script.md'), 'utf8'), /Updated local article[\s\S]*Offline photo.*figure-1.jpg/)
    assert.deepEqual(readFileSync(join(folder, 'cover-original.jpg')), original)
    assert.deepEqual(readFileSync(join(folder, 'figure-1.jpg')), original)

    const version = await request('version')
    assert.deepEqual(await version.json(), { current: '2.7.2', updateAvailable: false })
    let client
    runInNewContext(readFileSync(join(packageDir, 'dist/client.js'), 'utf8'), {
      window: { __ModuleLoader__: { load: definition => { client = definition } } },
    })
    assert.equal(client.id, 'dsh-media-desk')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    rmSync(temp, { recursive: true, force: true })
  }
})
