/** Local transport. The macOS account owns the socket directory and the CLI grant. */
import { once } from 'node:events'
import { chmod, mkdir, unlink } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createConnection } from 'node:net'
import { join } from 'node:path'
import { maxRequestBytes } from './protocol.mjs'

function fail(res, code, message) {
  if (!res.writableEnded) res.end(JSON.stringify({ ok: false, error: { code, message } }))
}

async function serve(req, res, handle, signal) {
  res.setHeader('content-type', 'application/json')
  if (req.method !== 'POST' || req.url !== '/cli' || req.headers['x-yourbuddy-cli'] !== '1') {
    return fail(res, 'USAGE', 'Expected a YourBuddy CLI request.')
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > maxRequestBytes) return fail(res, 'REQUEST_TOO_LARGE', 'Reduce the request size.')
    chunks.push(chunk)
  }
  let command
  try {
    command = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch (error) {
    return fail(res, 'USAGE', 'Invalid CLI request.')
  }
  res.end(JSON.stringify(await handle(command, signal)))
}

async function bind(server, path) {
  try {
    await once(server.listen(path), 'listening')
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error
    // Only a refused connection indicates a stale socket left by an abnormal exit.
    const probe = createConnection(path)
    try {
      await once(probe, 'connect')
      throw error
    } catch (reason) {
      if (reason.code !== 'ECONNREFUSED') throw reason
    } finally {
      probe.destroy()
    }
    await unlink(path)
    await once(server.listen(path), 'listening')
  }
}

/**
 * Admit CLI work through Desktop's update lock and drain it on plugin teardown.
 * @param {object} ctx - Desktop Host Context.
 * @param {string} home - Desktop DSH home.
 * @param {Function} handle - Resolve the current grant and dispatch one command.
 * @returns {Promise<Function>} Async shutdown handler.
 */
export async function listen(ctx, home, handle) {
  const directory = join(home, 'cli')
  const path = join(directory, 'host.sock')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const controller = new AbortController()
  const active = new Set()
  const server = createServer((req, res) => {
    const connection = new AbortController()
    res.once('close', () => connection.abort())
    const signal = AbortSignal.any([controller.signal, connection.signal])
    const task = ctx.waterfall('connection/request', req, res, () => serve(req, res, handle, signal))
      .catch(error => {
        ctx.logger.warn('YourBuddy CLI request failed: ' + (error.code ?? error.name))
        fail(res, 'EXECUTION_ERROR', 'YourBuddy could not complete this operation. Check the result before retrying.')
      })
    active.add(task)
    void task.finally(() => active.delete(task))
  })
  try {
    await bind(server, path)
    await chmod(path, 0o600)
  } catch (error) {
    if (server.listening) server.close()
    throw error
  }
  return async () => {
    controller.abort()
    const closed = new Promise(resolve => server.close(resolve))
    server.closeAllConnections()
    await closed
    await Promise.allSettled(active)
  }
}
