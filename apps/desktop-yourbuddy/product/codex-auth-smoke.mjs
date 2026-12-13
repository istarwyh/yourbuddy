/** Run the installed macOS package offline. An optional second argument stages the candidate against a DSH checkout. */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { prepareCodexAuth } from './codex-auth.mjs'

const [, , application = '/Applications/YourBuddy Desktop.app', upstream] = process.argv
const home = mkdtempSync(join(tmpdir(), 'yourbuddy-codex-smoke-'))
let delegated = false
const server = createServer((request, response) => {
  request.resume()
  if (request.url !== '/v1/responses') return response.writeHead(404).end()
  delegated = true
  const item = { type: 'message', id: 'local', role: 'assistant',
    content: [{ type: 'output_text', text: 'Local delegate finished', annotations: [] }], status: 'completed' }
  const events = [
    { type: 'response.created', response: { id: 'delegate', status: 'in_progress' } },
    { type: 'response.output_item.done', item },
    { type: 'response.completed', response: { id: 'delegate', status: 'completed', output: [item],
      usage: { input_tokens: 1, output_tokens: 2, total_tokens: 3 } } },
  ]
  response.writeHead(200, { 'content-type': 'text/event-stream' })
  response.end(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join(''))
})

try {
  const app = join(home, 'YourBuddy Desktop.app')
  execFileSync('/bin/cp', ['-cR', resolve(application), app])
  const resources = join(app, 'Contents/Resources')
  const runtime = join(resources, 'runtime')
  const codex = join(home, '.codex')
  const dsh = join(home, '.dsh')
  const profile = join(dsh, 'profiles/headless')
  const workspace = join(home, 'work')
  for (const directory of [codex, profile, workspace]) mkdirSync(directory, { recursive: true })
  const candidate = upstream && join(home, 'candidate')
  if (candidate) prepareCodexAuth(candidate, resolve(upstream))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address()
  writeFileSync(join(codex, 'config.toml'), `model_provider = "local_fixture"
model = "gpt-5.4"
[model_providers.local_fixture]
name = "Local fixture"
base_url = "http://127.0.0.1:${port}/v1"
wire_api = "responses"
supports_websockets = false
request_max_retries = 0
stream_max_retries = 0
`)
  const payload = { exp: Math.floor(Date.now() / 1000) + 3600,
    'https://api.openai.com/auth': { chatgpt_account_id: 'fixture', chatgpt_plan_type: 'plus' } }
  const token = 'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify(payload)).toString('base64url') + '.fixture'
  const auth = join(home, 'fixture.json')
  writeFileSync(auth, JSON.stringify({ auth_mode: 'chatgpt', last_refresh: new Date().toISOString(),
    tokens: { access_token: token, account_id: 'fixture', refresh_token: 'fixture' } }))
  const login = join(home, 'fake-login')
  writeFileSync(login, `#!/bin/sh
case "$*" in
  --version) echo codex-cli-fixture ;;
  login) exit 0 ;;
  "login --device-auth") printf 'https://auth.openai.com/codex/device\\n2. Enter this one-time code\\n\\033[1mABCD-1234\\033[0m\\n' >&2 ;;
  *) exit 1 ;;
esac
`, { mode: 0o700 })
  const probe = join(home, 'probe.mjs')
  writeFileSync(probe, `import { createRequire } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
export const inject = ['codexAuth']
export async function apply(ctx) {
  const require = createRequire(${JSON.stringify(join(resources, 'app.asar/dsh/package.json'))})
  const workbench = await import(require.resolve('dsh-yourbuddy-workbench-client'))
  // The headless profile lacks the unrelated desktop proxy endpoint.
  workbench.apply({ on: ctx.on.bind(ctx), effect() {} })
  for (let n = 0; n < 100 && !ctx.codexAuth.available; n++) await delay(25)
  const device = await ctx.codexAuth.login('device')
  const browser = await ctx.codexAuth.login('browser')
  process.send({ type: 'login-probed', ok: browser.started && device.deviceCode === 'ABCD-1234' })
}
`)
  writeFileSync(join(profile, 'package.json'), JSON.stringify({
    name: 'dsh-profile-headless', private: true, dependencies: {},
    dsh: { profile: { bundles: ['@deepseek-ai/dsh-base', '@deepseek-ai/dsh-headless',
      'dsh-codex-auth', '@deepseek-ai/dsh-subagent-codex'] } },
  }))
  writeFileSync(join(profile, 'cordis.patch.yml'), JSON.stringify([
    { id: 'agent-default-model', config: { provider: 'openai-codex', model: 'gpt-6.1-sol' } },
    { id: 'llm-codex-auth', config: { authJsonPath: auth, codexCommand: login } },
    { insert: [{ id: 'local-login-probe', name: pathToFileURL(probe).href }] },
  ]))
  // macOS cannot nest a second seatbelt around bash. The outer policy confines
  // the whole test tree to the one local mock, including the native app-server.
  const policy = `(version 1)(allow default)(deny network-outbound)(allow network-outbound (remote ip "localhost:${port}"))`
  const child = spawn('/usr/bin/sandbox-exec', [
    '-p', policy, join(app, 'Contents/MacOS/YourBuddy Desktop'), '--expose-internals',
    '--import', new URL('./codex-auth-fixture.mjs', import.meta.url).href,
    join(resources, 'app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js'),
    '--profile', 'headless', '--permission-mode', 'danger-full-access', '--approval-policy', 'never', '--json', 'YourBuddy smoke',
  ], {
    cwd: workspace, timeout: 30000, stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    env: { HOME: home, USER: 'yb-test', DSH_HOME: dsh, CODEX_HOME: codex, DSH_AGENTS_HOME: join(home, '.agents'),
      ELECTRON_RUN_AS_NODE: '1', YOURBUDDY_DESKTOP: '1', YOURBUDDY_TASK_NOTIFICATIONS: '1',
      NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost',
      PATH: [join(runtime, 'cli/bin'), join(runtime, 'cli/host'), join(runtime, 'primary-runtime/dependencies/node/bin'), '/usr/bin', '/bin'].join(':'),
      ...(candidate ? { YOURBUDDY_CODEX_CANDIDATE: candidate } : {}),
    },
  })
  let out = ''
  let err = ''
  const messages = []
  child.stdout.setEncoding('utf8').on('data', chunk => { out += chunk })
  child.stderr.setEncoding('utf8').on('data', chunk => { err += chunk })
  child.on('message', message => messages.push(message))
  const [code] = await once(child, 'close')
  assert.equal(code, 0, err.slice(-2000) + out.slice(-500))
  const rows = out.trim().split('\n').filter(line => line.startsWith('{')).map(line => JSON.parse(line))
  const results = rows.filter(row => row.type === 'tool_result')
  assert.equal(results.length, 6, out.slice(-500))
  for (const row of results) assert.equal(row.status, 'completed', row.result)
  assert.match(results[0].result, /Local fixture search/)
  assert.match(results[1].result, /Created 1 durable image/)
  assert.match(results[2].result, /\(generated\)/)
  assert.match(results[3].result, /^v24\..+\n11\..+\n0\.3\./)
  assert.equal(delegated, true)
  assert.equal(JSON.parse(results[5].result).timedOut, false)
  assert.equal(rows.at(-1).reason.kind, 'completed')
  assert.deepEqual(messages, [{ type: 'login-probed', ok: true }, { type: 'yourbuddy-turn-completed' }])
  console.log('PASS: Codex login, GPT-6.1 Sol, search, durable image, image catalog, shell, native delegation, completion IPC')
} finally {
  server.close()
  rmSync(home, { recursive: true, force: true })
}
