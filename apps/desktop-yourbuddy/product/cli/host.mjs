/** Local CLI access to enabled Desktop capabilities under a separate DSH principal. */
import { YourBuddyCliError } from './errors.mjs'
import { desktopMethods, desktopOperation, unique } from './operations.mjs'
import { toolOperations } from './tools.mjs'
import { listen } from './socket.mjs'

const principal = { kind: 'yourbuddy-cli' }
const denied = { ok: false, error: { code: 'ACCESS_DENIED', message: 'Check YourBuddy CLI access in Settings > General.' } }

/**
 * Re-read DSH scopes at each call, including after the client has obtained help.
 * @param {object} ctx - Desktop Host.
 * @param {object} peer - CLI peer.
 * @param {string} access - Current grant from the workbench settings.
 * @param {Function} projectToolSchema - DSH schema projector.
 * @param {object} request - Decoded CLI request.
 * @param {AbortSignal} signal - Connection and plugin lifetime.
 * @returns {Promise<object>} JSON result for the CLI.
 */
export async function dispatch(ctx, peer, access, projectToolSchema, request, signal) {
  if (access === 'off') return denied
  let operations
  try {
    operations = unique([
      ...desktopMethods(ctx, access).map(endpoint => desktopOperation(ctx, peer, endpoint)),
      ...toolOperations(ctx, projectToolSchema, access),
    ])
  } catch (error) {
    if (!(error instanceof YourBuddyCliError)) throw error
    return { ok: false, error: { code: error.code, message: error.message } }
  }
  if (request?.op === 'list') {
    return { ok: true, data: { commands: operations.map(({ id, description, effect }) => ({ id, description, effect })) } }
  }
  const operation = operations.find(item => item.id === request?.id)
  if (!operation) return { ok: false, error: { code: 'UNAVAILABLE', message: 'Run y8 capabilities to see permitted operations.' } }
  const { invoke, ...info } = operation
  if (request.op === 'describe') return { ok: true, data: info }
  if (request.op !== 'invoke' || !request.args || typeof request.args !== 'object' || Array.isArray(request.args)) {
    return { ok: false, error: { code: 'USAGE', message: 'Expected operation arguments.' } }
  }
  signal.throwIfAborted()
  try {
    return { ok: true, data: await invoke(request.args, signal) }
  } catch (error) {
    if (error.code === 'remote-access/denied') return denied
    if (error.publicFailure) return { ok: false, error: error.publicFailure() }
    if (error instanceof YourBuddyCliError) return { ok: false, error: { code: error.code, message: error.message } }
    throw error
  }
}

/**
 * Bind the CLI to this Desktop lifetime. A local process never receives Desktop's owner cookie.
 * @param {object} ctx - Context with the Desktop Gateway, connection and tool services.
 * @param {object} access - Volatile user setting.
 * @param {Function} projectToolSchema - DSH schema projector.
 */
export async function serveCli(ctx, access, projectToolSchema) {
  const peer = ctx.connection.createPeer({ principal, interactions: 'none' })
  ctx.remoteAccess.registerPolicy(principal.kind, {
    bindings: () => [{
      resource: { kind: 'global' },
      role: { resource: 'global', name: 'yourbuddy-cli', actions: desktopMethods(ctx, access.get()).map(item => item.namespace + '/' + item.method) },
    }],
  })
  const invalidate = () => ctx.remoteAccess.invalidate(principal)
  ctx.on('loader/volatile-update', invalidate)
  ctx.on('tools/change', invalidate)
  ctx.typert.local.subscribe(invalidate)
  await ctx.effect(async () => {
    const handle = (request, signal) => dispatch(ctx, peer, access.get(), projectToolSchema, request, signal)
    return listen(ctx, process.env.DSH_HOME, handle)
  }, 'YourBuddy CLI socket')
}
