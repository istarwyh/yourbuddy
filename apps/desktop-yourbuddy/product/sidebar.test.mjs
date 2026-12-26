/** Exercise the staged Better Sidebar installer with the Desktop plugin manager's remote calls. */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { compileFunction } from 'node:vm'
import { prepareSidebar } from './sidebar.mjs'

test('Better Sidebar installs missing sidechat and reuses the bundled plugin', async t => {
  const temp = mkdtempSync(join(tmpdir(), 'yourbuddy-sidebar-test-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  prepareSidebar(temp, process.env.DSH_SOURCE ?? join(import.meta.dirname, '../../..'))
  const source = readFileSync(join(temp, 'lib/client.js'), 'utf8')
  const start = source.indexOf('const OFFICIAL_SIDECHAT_PLUGIN_ID')
  const end = source.indexOf('// src/client/sidechat/sidechat-list.ts', start)
  assert.ok(start >= 0 && end > start, 'Expected the official sidechat module in Better Sidebar')
  const ensure = compileFunction(`${source.slice(start, end)}\nreturn ensureOfficialSidechat`)()

  const name = '@deepseek-ai/dsh-client-ui-sidechat'
  const { upstream } = JSON.parse(readFileSync(join(import.meta.dirname, '../assembly.json'), 'utf8'))
  const version = upstream.tag.replace(/^dsh-v/u, '')
  const install = { enabled: true, expected: { name, version } }
  async function check(bundles, kind, ...changes) {
    const calls = []
    const reply = (method, value) => (...args) => {
      calls.push([method, ...args])
      return { ok: true, value }
    }
    const manager = {
      listBundles: reply('list', bundles),
      installBundle: reply('install', { application: 'applied' }),
      setBundleEnabled: reply('enable', { application: 'restart-required' }),
    }
    const services = { 'remote.pluginManager': manager, modules: { manifest: { release: { version } } } }
    const result = await ensure({ get: key => services[key] })
    assert.deepEqual(calls, [['list', { names: [name] }], ...changes])
    assert.equal(result.kind, kind)
  }

  await check([], 'reload-required', ['install', `${name}@${version}`, install])
  const bundled = { name, version, availability: 'installation', installed: false }
  await check([{ ...bundled, enabled: false }], 'restart-required', ['enable', name, true])
  await check([{ ...bundled, enabled: true }], 'ready')
  const installTarget = { spec: 'link:./sidechat', version }
  for (const enabled of [false, true]) {
    await check([{ name, availability: 'missing', installed: false, enabled, installTarget }],
      'reload-required', ['install', installTarget.spec, install])
  }
})
