/** A one-shot DSH profile that derives CLI flags from the active Desktop Host. */
import { request } from 'node:http'
import { join } from 'node:path'
import { addAbortSignal } from 'node:stream'
import { json } from 'node:stream/consumers'
import { parseArgs } from 'node:util'
import { maxRequestBytes } from './protocol.mjs'

export const name = 'yourbuddy-cli'
export const inject = ['cmdlineArgs', 'appReady', 'appExit']

const usage = [
  'yourbuddy setup',
  'yourbuddy capabilities --json',
  'yourbuddy describe <operation> --json',
  'yourbuddy <operation> [options] --json',
]
const access = 'Run YourBuddy Desktop under this Mac account and enable Settings > General > YourBuddy CLI.'
const failure = (code, message) => ({ ok: false, error: { code, message } })
const tooLarge = () => failure('REQUEST_TOO_LARGE', 'The encoded CLI request exceeds ' + maxRequestBytes + ' bytes.')

async function send(home, payload, signal) {
  if (!home) return failure('HOST_NOT_RUNNING', access)
  const body = JSON.stringify(payload)
  if (Buffer.byteLength(body) > maxRequestBytes) return tooLarge()
  try {
    return await new Promise((resolve, reject) => {
      const req = request({
        method: 'POST',
        socketPath: join(home, 'cli', 'host.sock'),
        path: '/cli',
        headers: { 'content-type': 'application/json', 'X-YourBuddy-CLI': '1' },
        agent: false,
        signal,
      }, res => resolve(json(res)))
      req.once('error', reject)
      req.end(body)
    })
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ECONNREFUSED') return failure('HOST_NOT_RUNNING', access)
    if (error.code === 'EACCES') return failure('ACCESS_DENIED', access)
    return failure('TRANSPORT_ERROR', 'Lost contact with YourBuddy Desktop. Check the outcome before retrying.')
  }
}

function describe(info) {
  const options = {}
  const words = ['yourbuddy', ...info.id.split('.')]
  for (const [key, schema] of Object.entries(info.input.properties ?? {})) {
    const stdin = key === info.stdin
    const flag = stdin ? 'stdin' : key
    options[flag] = { type: stdin ? 'boolean' : 'string' }
    const argument = stdin ? '--stdin' : '--' + flag + ' <' + (schema.type ?? 'value') + '>'
    const required = info.input.required?.includes(key) && !Object.hasOwn(info.defaults ?? {}, key)
    words.push(required ? argument : '[' + argument + ']')
  }
  return { options, usage: [...words, '--json'].join(' ') }
}

/**
 * Run one terminal request. Only an explicit invocation may consume stdin.
 * @param {string[]} argv - Arguments forwarded by the named DSH profile.
 * @param {object} io - Profile home directory, input stream and cancellation signal.
 * @returns {Promise<object>} One JSON response including any Host error.
 */
export async function runClient(argv, { home, input, signal }) {
  const args = Array.from(argv)
  if (args.at(-1) === '--json') args.pop()
  if (args[0] === '--json') args.shift()
  if (!args.length || (args.length === 1 && args[0] === '--help')) {
    return { ok: true, data: { usage, access } }
  }
  if (args.length === 1 && args[0] === 'capabilities') return send(home, { op: 'list' }, signal)

  const help = args[0] === 'describe'
  if (help) args.shift()
  const path = []
  while (args.length && !args[0].startsWith('-')) path.push(args.shift())
  if (!path.length || (help && args.length)) return failure('USAGE', usage.join('\n'))
  const id = path.join('.')
  const reply = await send(home, { op: 'describe', id }, signal)
  if (!reply.ok) return reply
  const info = reply.data
  const spec = describe(info)
  if (help || (args.length === 1 && args[0] === '--help')) {
    return { ok: true, data: { ...info, usage: spec.usage } }
  }

  const values = { ...info.defaults }
  try {
    const parsed = parseArgs({ args, options: spec.options })
    for (const [key, value] of Object.entries(parsed.values)) {
      if (info.stdin && key === 'stdin') continue
      const type = info.input.properties[key].type
      values[key] = type && type !== 'string' ? JSON.parse(value) : value
    }
    for (const key of info.input.required ?? []) {
      if (key !== info.stdin && !Object.hasOwn(values, key)) return failure('USAGE', spec.usage)
    }
    if (info.stdin && parsed.values.stdin) {
      if (input.isTTY) return failure('USAGE', spec.usage)
      input.setEncoding('utf8')
      let text = ''
      let bytes = 0
      for await (const part of addAbortSignal(signal, input)) {
        bytes += Buffer.byteLength(part)
        if (bytes > maxRequestBytes) return tooLarge()
        text += part
      }
      if (!text.trim()) return failure('USAGE', 'Supply non-empty text via --stdin.')
      values[info.stdin] = text
    } else if (info.stdin && info.input.required?.includes(info.stdin)) {
      return failure('USAGE', spec.usage)
    }
  } catch (error) {
    return failure('USAGE', error.message + '\n' + spec.usage)
  }
  return send(home, { op: 'invoke', id, args: values }, signal)
}

/**
 * Send a single reply before handing shutdown back to the DSH launcher.
 * @param {object} ctx - Cordis context supplied by the client profile.
 */
export function apply(ctx) {
  const argv = ctx.get('cmdlineArgs').get()
  const exit = ctx.get('appExit')
  const ready = ctx.get('appReady')
  const home = process.env.YOURBUDDY_CLI_HOME ?? process.env.DSH_HOME
  ctx.effect(() => {
    const controller = new AbortController()
    const { signal } = controller
    let pending
    const stop = ready.onReady(() => {
      pending = runClient(argv, { home, input: process.stdin, signal }).then(async reply => {
        if (signal.aborted) return
        await new Promise(resolve => process.stdout.write(JSON.stringify(reply) + '\n', resolve))
        exit(reply.ok ? 0 : reply.error.code === 'USAGE' ? 2 : 1)
      })
    })
    return async () => {
      stop()
      controller.abort()
      await pending
    }
  })
}
