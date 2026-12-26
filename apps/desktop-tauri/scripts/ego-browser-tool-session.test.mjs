import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../product/ego-browser/lib/index.js', import.meta.url), 'utf8')

function section(from, to, offset = 0) {
  const start = source.indexOf(from, offset)
  const end = source.indexOf(to, start)
  assert.ok(start >= 0 && end > start, from)
  return source.slice(start, end)
}

for (const name of ['ego_cli', 'ego_script']) {
  test(`${name} waits for the current session before acquiring its browser space`, async () => {
    const execute = section('execute: ', ',\n\t\t\tpresentCall:', source.indexOf(`name: "${name}"`))
    const seen = []
    const run = new Function('seen', `
      ${section('let pendingSessionId;', '/**\n* Per-session default space name')}
      ${section('let egoLockChain =', '/**\n* Build the env')}
      ${section('function callingSessionId(', '/**\n* Read-only browser probe')}
      const ctx = {}, cfg = {}
      function markEgoToolCall() { seen.push(currentSessionId()) }
      async function runWithStaleSpaceRetry() { throw new Error('browser offline') }
      const tool = { ${execute} }
      return withEgoLock(() => {
        pendingSessionId = 'first'
        const queued = tool.execute({}, { agent: { session: { id: 'second' } } })
        seen.push(currentSessionId())
        pendingSessionId = undefined
        return { queued, currentSessionId }
      })
    `)(seen)
    const { queued, currentSessionId } = await run
    await assert.rejects(queued, /browser offline/u)
    assert.deepEqual(seen, ['first', 'second'])
    assert.equal(currentSessionId(), undefined)
  })
}

test('the settings service can save both the tool profile and the idle timeout', () => {
  const resolveFields = new Function('prefs', `
    ${section('const volatilePrefs =', 'const Config$1 =')}
    return volatilePrefs
  `)
  const reload = { volatile: () => 'live' }
  const fields = resolveFields({ toolProfile: reload, idleTimeoutMin: reload })
  assert.equal(fields.toolProfile, 'live')
  assert.equal(fields.idleTimeoutMin, 'live')
})

test('switching profiles replaces core tools and retires every deferred registration', async () => {
  const install = new Function('noteEgoToolUse', 'callingSessionId', `
    ${section('const LITE_TOOL_NAMES =', 'const AUTO_ACTIVATION_NOTE =')}
    const AUTO_ACTIVATION_NOTE = ' (auto)'
    ${section('function installEgoToolProfiles(', 'function apply(ctx, config = {})')}
    return installEgoToolProfiles
  `)(() => {}, () => 'session')
  function scope() {
    const active = new Map()
    const effects = new Set()
    return {
      active,
      tools: {
        register(tool) {
          assert.equal(active.has(tool.name), false, tool.name)
          active.set(tool.name, tool)
          return () => active.delete(tool.name)
        },
      },
      effect(start) {
        const stop = start()
        const dispose = () => { if (effects.delete(dispose)) stop() }
        effects.add(dispose)
        return dispose
      },
      close() { for (const dispose of effects) dispose() },
    }
  }
  const ctx = scope()
  const agent = { ctx: scope() }
  const cfg = { toolProfile: 'full' }
  const listeners = new Set()
  const bridge = { onChange(fn) { listeners.add(fn); return () => listeners.delete(fn) } }
  const definitions = ['ego_click', 'ego_key', 'ego_http'].map(name => ({ name, description: name, execute: () => name }))
  const stop = install(ctx, cfg, bridge, definitions)
  function change(profile) {
    cfg.toolProfile = profile
    for (const listener of listeners) listener()
    return [...ctx.active.keys()]
  }
  assert.deepEqual(change('lite'), ['ego_click', 'ego_key'])
  assert.deepEqual(change('auto'), ['ego_click'])
  const click = ctx.active.get('ego_click')
  assert.equal(click.description, 'ego_click (auto)')
  await click.execute({}, { agent })
  await click.execute({}, { agent })
  assert.deepEqual([...agent.ctx.active.keys()], ['ego_key', 'ego_http'])
  assert.deepEqual(change('full'), ['ego_click', 'ego_key', 'ego_http'])
  assert.equal(agent.ctx.active.size, 0)
  assert.equal(ctx.active.get('ego_click').description, 'ego_click')
  change('auto')
  await ctx.active.get('ego_click').execute({}, {})
  assert.ok(ctx.active.has('ego_http'))
  assert.deepEqual(change('lite'), ['ego_click', 'ego_key'])
  stop()
  agent.ctx.close()
  assert.equal(listeners.size, 0)
  assert.equal(ctx.active.size, 0)
})
