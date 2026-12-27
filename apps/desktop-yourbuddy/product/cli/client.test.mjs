/** Exercise live schema discovery and invocation over a disposable Desktop socket. */
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { json } from 'node:stream/consumers'
import { test } from 'node:test'
import { runClient } from './client.mjs'
import { maxRequestBytes } from './protocol.mjs'

test('the CLI derives flags from the Host and propagates a revoked write without retrying', {
  skip: process.platform === 'win32',
}, async t => {
  const home = mkdtempSync(join(tmpdir(), 'yb-client-'))
  t.after(() => rmSync(home, { recursive: true, force: true }))
  const call = (args, body = '') => runClient(args, { home, signal: t.signal, input: Readable.from([body]) })
  assert.ok((await call(['--help'])).ok)
  assert.equal((await call(['capabilities'])).error.code, 'HOST_NOT_RUNNING')

  const id = 'notes.replace'
  const command = { id, description: 'Save a note', effect: 'replace' }
  const info = {
    ...command,
    input: {
      properties: { path: { type: 'string' }, text: { type: 'string' }, limit: { type: 'integer' } },
      required: ['path', 'text', 'limit'],
    },
    stdin: 'text',
    defaults: { limit: 5 },
  }
  const writes = []
  const server = createServer(async (req, res) => {
    assert.equal(req.url, '/cli')
    assert.equal(req.method, 'POST')
    assert.equal(req.headers['x-yourbuddy-cli'], '1')
    const request = await json(req)
    if (request.op === 'list') return res.end(JSON.stringify({ ok: true, data: { commands: [command] } }))
    assert.equal(request.id, id)
    if (request.op === 'describe') return res.end(JSON.stringify({ ok: true, data: info }))
    assert.equal(request.op, 'invoke')
    writes.push(request.args)
    if (writes.length > 1) return res.end(JSON.stringify({ ok: false, error: { code: 'ACCESS_DENIED', message: 'Revoked' } }))
    res.end(JSON.stringify({ ok: true, data: { saved: true } }))
  })
  mkdirSync(join(home, 'cli'))
  server.listen(join(home, 'cli', 'host.sock'))
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))

  const { data } = await call(['capabilities', '--json'])
  assert.deepEqual(data.commands, [command])
  const help = await call(['describe', id, '--json'])
  assert.equal(help.data.usage, 'yourbuddy notes replace --path <string> --stdin [--limit <integer>] --json')
  assert.deepEqual(help, await call(['notes', 'replace', '--help']))
  assert.equal((await call([id, '--stdin'], 'draft')).error.code, 'USAGE')
  const args = ['notes', 'replace', '--path', '本地 文件', '--stdin', '--json']
  assert.equal((await call(args, 'x'.repeat(maxRequestBytes))).error.code, 'REQUEST_TOO_LARGE')
  const text = '台词\n第二行\n'
  assert.deepEqual(await call(args, text), { ok: true, data: { saved: true } })
  const denied = await call([id, '--path', 'title', '--limit', '3', '--stdin'], text)
  assert.deepEqual(denied.error, { code: 'ACCESS_DENIED', message: 'Revoked' })
  assert.deepEqual(writes, [{ path: '本地 文件', text, limit: 5 }, { path: 'title', text, limit: 3 }])
})
