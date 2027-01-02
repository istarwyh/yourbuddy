/** Session-scoped discovery and execution of the Creator readiness operation. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HarnessError, toolOperations } from './source-fixture.mjs'

function cliFailure(code) {
  return error => error instanceof HarnessError && error.name === 'YourBuddyCliError' && error.code === code
}

function fixture() {
  const controller = new AbortController()
  const main = { session: { header: {} }, runMaintenance: job => job(controller.signal) }
  const sessions = new Map([
    ['side', { session: { header: { origin: 'side' } } }],
    ['child', { session: { header: { origin: 'subagent' } } }],
    ['limited', { session: { header: {} } }],
    ['main', main],
  ])
  const definition = {
    name: 'fiction_report', parameters: { type: 'object', properties: {} },
    product: { id: 'fiction.report', effect: 'read', description: 'Public status.',
      project: ({ status: { capabilities } }) => ({ capabilities: Object.fromEntries(Object.entries(capabilities)
        .filter(([key]) => key !== 'coverCredential').map(([key, value]) => [key, value.state])) }) },
  }
  const ctx = {
    agents: {
      list: () => [...sessions.values()],
      get: id => sessions.get(id),
      withInitiator(agent, run) {
        assert.equal(agent, main)
        return run()
      },
    },
    tools: {
      getAll(agent) {
        return agent === sessions.get('limited') ? [] : [definition]
      },
      execute: () => assert.fail('Unexpected tool execution'),
    },
  }
  return { ctx, main, controller, list: () => toolOperations(ctx, definition => definition, 'read') }
}

test('the selected session runs the guide through DSH and returns only workflow readiness', async () => {
  const { ctx, main, list } = fixture()
  const [operation] = list()
  assert.equal(operation.id, 'fiction.report')
  assert.deepEqual(operation.input.required, ['session'])
  const states = {
    library: 'ready', screenStudio: 'unsupported', subtitleSkill: 'missing', coverSkill: 'missing',
    publishSync: 'ready', editingSkill: 'ready', publishSkill: 'ready', articleSkill: 'ready', wechatPublisherSkill: 'missing',
  }
  const capabilities = Object.fromEntries(Object.entries(states).map(([key, state]) => [key, { state, path: '/private' }]))
  capabilities.coverCredential = { state: 'ready' }
  ctx.tools.execute = ({ agent, calls }) => {
    assert.equal(agent, main)
    assert.equal(calls.length, 1)
    assert.equal(calls[0].name, 'fiction_report')
    assert.equal(calls[0].arguments, '{}')
    const value = { guide: 'private', status: { settings: {}, capabilities } }
    return { results: [{ result: { isError: false, value } }] }
  }
  assert.deepEqual(await operation.invoke({ session: 'main' }, new AbortController().signal), { capabilities: states })
})

test('session selection cannot reach a hidden, revoked, child or side-session tool', async () => {
  const { ctx, list } = fixture()
  const [operation] = list()
  const signal = new AbortController().signal
  for (const session of ['side', 'child', 'limited', 'closed']) {
    await assert.rejects(operation.invoke({ session }, signal), cliFailure('TOOL_UNAVAILABLE'))
  }
  await assert.rejects(operation.invoke({ session: 'main', name: 'run_code' }, signal), cliFailure('USAGE'))
  ctx.tools.getAll = () => []
  assert.deepEqual(list(), [])
  await assert.rejects(operation.invoke({ session: 'main' }, signal), cliFailure('TOOL_UNAVAILABLE'))
})

test('tool policy denials and Agent cancellation end the operation without returning results', async () => {
  const { ctx, list, controller } = fixture()
  const [operation] = list()
  const run = () => operation.invoke({ session: 'main' }, new AbortController().signal)
  ctx.tools.execute = () => ({ results: [{ result: { isError: true, error: { info: { code: 'APPROVAL_REJECTED' } } } }] })
  await assert.rejects(run(), cliFailure('APPROVAL_REJECTED'))
  ctx.tools.execute = ({ signal }) => {
    controller.abort()
    signal.throwIfAborted()
  }
  await assert.rejects(run(), { name: 'AbortError' })
})

test('a busy session refuses maintenance and an unavailable root removes the operation', async () => {
  const { ctx, main, list } = fixture()
  const [operation] = list()
  main.runMaintenance = () => { throw new Error('already active') }
  await assert.rejects(operation.invoke({ session: 'main' }, new AbortController().signal), cliFailure('SESSION_BUSY'))
  ctx.tools.getAll = () => { throw new HarnessError('missing root', 'TOOL_REGISTRY_UNAVAILABLE') }
  assert.deepEqual(list(), [])
})
