/** Local-only transport for codex-auth-smoke.mjs. Loaded by Electron in a disposable DSH home. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { zstdDecompressSync } from 'node:zlib'

const candidate = process.env.YOURBUDDY_CODEX_CANDIDATE
if (candidate) {
  // Keep imports anchored to the installed ASAR so the actual host provides all peers.
  registerHooks({
    resolve(specifier, context, next) {
      if (specifier === './yourbuddy-login.js' && context.parentURL.includes('/dsh-codex-auth/lib/')) {
        return { shortCircuit: true, url: pathToFileURL(join(candidate, 'lib/yourbuddy-login.js')).href }
      }
      return next(specifier, context)
    },
    load(url, context, next) {
      if (!url.includes('/dsh-codex-auth/lib/')) return next(url, context)
      const file = join(candidate, 'lib', url.split('/').at(-1))
      return { shortCircuit: true, format: 'module', source: readFileSync(file, 'utf8') }
    },
  })
}

const tools = [
  ['web_search', { queries: ['local search'] }],
  ['generate_image', { prompt: 'A small dot' }],
  ['list_images', { origin: 'generated' }],
  ['bash', { description: 'Check bundled tools', command: 'node --version && pnpm --version && dsh --version' }],
  ['subagent_codex', { description: 'Check local delegation', prompt: 'Reply with ok' }],
  ['wait_agent', { timeout_ms: 10000 }],
]
let step = 0

// One PNG from DSH's attachment-local tests, including the encoded image's checksum.
const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNgZGIGAAAOAAeCcsnOAAAAAElFTkSuQmCC'

globalThis.fetch = async (url, init) => {
  const path = new URL(url).pathname
  if (path === '/backend-api/codex/alpha/search') {
    return Response.json({ output: 'Local fixture search', results: [{ title: 'Local', url: 'https://example.invalid/' }] })
  }
  if (path === '/backend-api/codex/images/generations') {
    return Response.json({ created: 1760000000, data: [{ b64_json: pixel }] })
  }
  assert.equal(path, '/backend-api/codex/responses')
  const request = JSON.parse(zstdDecompressSync(init.body).toString())
  const main = request.input.some(entry => entry.role === 'user' && entry.content[0]?.text === 'YourBuddy smoke')
  if (main) assert.equal(request.model, 'gpt-6.1-sol')
  if (main && step === 2) {
    const result = request.input.find(entry => entry.type === 'function_call_output' && entry.call_id === 'call-2')
    assert.ok(result.output.some(block => block.type === 'input_image'), 'the next model call must see the generated image')
  }
  if (main && step === tools.length) {
    assert.ok(request.input.some(entry => Array.isArray(entry.content)
      && entry.content.some(block => block.text === 'Local delegate finished')), 'the parent must receive the Codex answer')
  }
  const tool = main && tools[step++]
  const item = tool ? {
    type: 'function_call', id: 'fc-' + step, call_id: 'call-' + step, name: tool[0],
    arguments: JSON.stringify(tool[1]), status: 'completed',
  } : {
    type: 'message', id: 'msg-local', role: 'assistant', status: 'completed',
    content: [{ type: 'output_text', text: 'Fixture complete', annotations: [] }],
  }
  const response = {
    id: 'response-' + step, status: 'completed', output: [item],
    usage: { input_tokens: 10, output_tokens: 3, total_tokens: 13 },
  }
  const events = [
    { type: 'response.created', response: { ...response, output: [], status: 'in_progress' } },
    { type: 'response.output_item.added', output_index: 0, item: {
      ...item, status: 'in_progress', ...(tool ? { arguments: '' } : { content: [] }),
    } },
    ...tool ? [
      { type: 'response.function_call_arguments.delta', output_index: 0, item_id: item.id, delta: item.arguments },
      { type: 'response.function_call_arguments.done', output_index: 0, item_id: item.id, arguments: item.arguments },
    ] : [
      { type: 'response.content_part.added', output_index: 0, content_index: 0, part: { type: 'output_text', text: '', annotations: [] } },
      { type: 'response.output_text.delta', output_index: 0, content_index: 0, item_id: item.id, delta: 'Fixture complete' },
      { type: 'response.output_text.done', output_index: 0, content_index: 0, item_id: item.id, text: 'Fixture complete' },
    ],
    { type: 'response.output_item.done', output_index: 0, item },
    { type: 'response.completed', response },
  ]
  return new Response(events.map(event => 'data: ' + JSON.stringify(event) + '\n\n').join(''),
    { headers: { 'content-type': 'text/event-stream' } })
}
