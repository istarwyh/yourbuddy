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

test('changing the tool profile requests plugin reload while the idle timeout stays live', () => {
  const resolveFields = new Function('prefs', `
    ${section('const volatilePrefs =', 'const Config$1 =')}
    return volatilePrefs
  `)
  const reload = { volatile: () => 'live' }
  const fields = resolveFields({ toolProfile: reload, idleTimeoutMin: reload })
  assert.equal(fields.toolProfile, reload)
  assert.equal(fields.idleTimeoutMin, 'live')
})
