/** Access and discovery across the real per-user CLI transport and a changing Host. */
import assert from 'node:assert/strict'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { test } from 'node:test'
import { runClient } from './client.mjs'
import { HarnessError, serveCli } from './source-fixture.mjs'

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
  const endpoint = { service: 'oilCreator', namespace: 'oilCreator', method: 'setScript', parameters: [{ codec: { schema } }] }
  const service = { isScriptEditing: () => editing }
  const ctx = {
    get: name => name === 'oilCreator' ? service : undefined,
    typert: { local: { list: () => enabled ? [endpoint, { ...endpoint, method: 'getSettings' }] : [] } },
    typertGateway: {
      async invoke({ namespace, method, args, peer }) {
        assert.equal(peer.principal.kind, 'yourbuddy-cli')
        assert.deepEqual(policy.bindings()[0].role.actions, [namespace + '/' + method])
        if (args.request.id === 'missing') throw new HarnessError('Private library detail', 'NOT_FOUND')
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
  const id = 'library.set-script'
  const save = () => call(['library', 'set-script', '--id', 'draft', '--stdin'], 'new text')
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
  const missing = await call(['library', 'set-script', '--id', 'missing', '--stdin'], 'new text')
  assert.deepEqual(missing.error, { code: 'NOT_FOUND', message: 'Unknown draft ID.' })
  assert.deepEqual(calls, [{ id: 'draft', text: 'new text' }])
  enabled = false
  assert.deepEqual((await call(['capabilities'])).data.commands, [])
  assert.equal((await save()).error.code, 'UNAVAILABLE')
})
