/** Access and discovery across the real per-user CLI transport and a changing Host. */
import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { runClient } from './client.mjs'
import { productPlugin } from '../domain.mjs'
import { dispatch, HarnessError, serveCli } from './source-fixture.mjs'

test('CLI reads live Typert grants, respects update admission and never exposes the owner API', {
  skip: process.platform === 'win32',
}, async t => {
  const home = await mkdtemp(join(tmpdir(), 'yb-host-'))
  const previous = process.env.DSH_HOME
  t.after(async () => {
    if (previous === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previous
    await rm(home, { recursive: true, force: true })
  })
  process.env.DSH_HOME = home
  let grant = 'off'
  let editing = false
  let updating = false
  let enabled = true
  let policy
  let dispose
  const calls = []
  const schema = {
    toJSONSchema: () => ({ type: 'object', properties: { id: { type: 'string' }, text: { type: 'string' } }, required: ['id', 'text'] }),
    safeParse: data => ({ success: true, data }),
  }
  const endpoint = { service: 'fiction', namespace: 'fiction', method: 'applyChanges', invocation: { kind: 'direct' },
    parameters: [{ wire: 'request', codec: { schema } }],
    product: { id: 'fiction.change', effect: 'replace', description: 'Modify text.', stdin: 'text', project: ({ id }) => ({ id }) } }
  const service = { isScriptEditing: () => editing }
  const ctx = {
    get: name => name === 'fiction' ? service : undefined,
    typert: { local: { subscribe: () => () => {}, list: () => enabled ? [endpoint, { ...endpoint, product: undefined, method: 'getSettings' }] : [] } },
    typertGateway: {
      async invoke({ namespace, method, args, peer }) {
        assert.equal(peer.principal.kind, 'yourbuddy-cli')
        assert.deepEqual(policy.bindings()[0].role.actions, [namespace + '/' + method])
        if (service.isScriptEditing() || args.request.id === 'missing') {
          const code = editing ? 'CONFLICT' : 'NOT_FOUND'
          throw Object.assign(new HarnessError('Private library detail', code), {
            publicFailure: () => ({ code, message: 'Unknown draft ID.' }),
          })
        }
        calls.push(args.request)
        return { ...args.request, secrets: { private: true } }
      },
    },
    agents: { list: () => [] },
    connection: { createPeer: options => options },
    remoteAccess: { registerPolicy(kind, value) { assert.equal(kind, 'yourbuddy-cli'); policy = value } },
    async effect(start) { dispose = await start() },
    on() {},
    async waterfall(event, req, res, next) {
      assert.equal(event, 'connection/request')
      if (updating) { res.writeHead(503); res.end(); return }
      await next()
    },
  }
  await serveCli(ctx, { get: () => grant })
  t.after(() => dispose())
  const call = (args, text = '') => runClient(args, { home, input: Readable.from([text]), signal: t.signal })
  const id = 'fiction.change'
  const save = () => call(['fiction', 'change', '--id', 'draft', '--stdin'], 'new text')
  assert.equal((await stat(join(home, 'cli/host.sock'))).mode & 0o777, 0o600)
  assert.equal((await call(['capabilities'])).error.code, 'ACCESS_DENIED')
  grant = 'write'
  assert.deepEqual((await call(['capabilities'])).data.commands.map(item => item.id), [id])
  assert.equal((await call(['describe', id])).data.stdin, 'text')
  grant = 'read'
  assert.deepEqual(policy.bindings()[0].role.actions, [])
  assert.equal((await save()).error.code, 'UNAVAILABLE')
  grant = 'write'
  editing = true
  assert.equal((await save()).error.code, 'CONFLICT')
  editing = false
  updating = true
  assert.equal((await save()).ok, false)
  assert.deepEqual(calls, [])
  updating = false
  assert.deepEqual(await save(), { ok: true, data: { id: 'draft' } })
  const missing = await call(['fiction', 'change', '--id', 'missing', '--stdin'], 'new text')
  assert.deepEqual(missing.error, { code: 'NOT_FOUND', message: 'Unknown draft ID.' })
  assert.deepEqual(calls, [{ id: 'draft', text: 'new text' }])
  enabled = false
  assert.deepEqual((await call(['capabilities'])).data.commands, [])
  assert.equal((await save()).error.code, 'UNAVAILABLE')
})

test('generated product tags follow the live descriptor, its current strict input and the selected Gateway', async t => {
  const id = 'studio.review'
  const endpoint = {
    service: 'chapter', id: 'book#studio/review', namespace: 'studio', method: 'review', invocation: { kind: 'direct' },
    input({ strict }) {
      assert.equal(strict, true)
      return {
        jsonSchema: { type: 'object', properties: { page: { type: 'integer' } }, required: ['page'] },
        create: () => ({ safeParse: data => ({ success: Number.isInteger(data.page), data }) }),
      }
    },
  }
  const model = { id: endpoint.id, summary: 'Review a page.', tags: [{ name: 'product', comment: id + ' read' }] }
  const domain = { apply() {}, packageModel: { invocations: [model] }, TYPERT: { invocations: [endpoint] } }
  let methods
  const ctx = {
    get: key => key === 'chapter', agents: { list: () => [] },
    typert: { register({ invocations }) { methods = invocations }, local: { list: () => methods } },
    typertGateway: { invoke: ({ args }) => args.page },
  }
  await productPlugin(domain).apply(ctx)
  const call = request => dispatch(ctx, {}, 'read', undefined, { id, ...request }, t.signal)
  assert.equal((await call({ op: 'describe' })).data.input.properties.page.type, 'integer')
  assert.equal((await call({ op: 'invoke', args: { page: 3 } })).data, 3)
  assert.equal((await call({ op: 'invoke', args: { page: true } })).error.code, 'USAGE')
  methods.push(methods[0])
  assert.equal((await call({ op: 'list' })).error.code, 'INVALID_OPERATION')
  methods.pop()
  delete methods[0].product.effect
  assert.equal((await call({ op: 'list' })).error.code, 'INVALID_OPERATION')
  assert.throws(() => productPlugin({ ...domain, TYPERT: { invocations: [] } }), /Missing Typert method/u)
})
