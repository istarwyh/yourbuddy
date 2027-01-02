/** The Loader exposes this entry's volatile fields to the profile's shared settings form. */
import { createHostNetworkProxyRoute } from '../../desktop-tauri/product/personal-workbench/src/host-network-proxy.ts'
import Schema from '@deepseek-ai/schemastery'
import { projectToolSchema } from '@deepseek-ai/dsh-tools'
import { allowed, desktopOperation, unique } from './cli/operations.mjs'
import { productContribution, productPlugin } from './domain.mjs'
import domains from 'yourbuddy:domains'
import { serveCli } from './cli/host.mjs'
import { defaultCliAccess } from './cli/protocol.mjs'
import { WorkbenchSettingsSchema } from '../../desktop-tauri/product/personal-workbench/src/settings.ts'

export const Config = Schema.object({
  ...WorkbenchSettingsSchema.dict,
  cliAccess: Schema.union(['off', 'read', 'write']).default(defaultCliAccess).volatile(),
})

/** The active Host probe uses this profile's authenticated Web server. */
export const inject = ['webServer']

/**
 * Keep the current Host's network result distinct from the proposed settings.
 * @param {object} ctx - Desktop Host plugin context.
 * @param {object} config - Live profile settings.
 */
export function apply(ctx, config) {
  if (process.env.YOURBUDDY_DESKTOP === '1') {
    for (const domain of domains) ctx.plugin(productPlugin(domain))
    ctx.inject(['connection', 'remoteAccess', 'typert', 'typertGateway', 'agents', 'tools'], async host => {
      try {
        await serveCli(host, config.cliAccess, projectToolSchema)
      } catch (error) {
        host.logger.warn('YourBuddy CLI unavailable: ' + (error.code ?? error.message))
      }
    })
  }
  ctx.effect(() => ctx.webServer.register(createHostNetworkProxyRoute()), 'YourBuddy Host network probe')
  if (process.env.YOURBUDDY_TASK_NOTIFICATIONS !== '1') return
  ctx.on('session/event', (session, event) => {
    if (event.type !== 'turn/end' || event.data.reason.kind !== 'completed') return
    if (session.header.origin === 'subagent' || session.header.origin === 'side' || !process.connected) return
    // Never include task text or file names in a lock-screen notification.
    process.send?.({ type: 'yourbuddy-turn-completed' }, error => {
      if (error && process.connected) ctx.logger.warn('Could not deliver task notification')
    })
  })
}

/** Exercise the installed codecs before signing. No endpoints or permissions are registered here. */
export function verifyOperations(methods, tools) {
  const local = domains.flatMap(domain => domain.TYPERT
    ? productContribution(domain.TYPERT, domain.packageModel).invocations : [])
  const direct = [...methods, ...local].filter(item => allowed(item.product, 'write'))
  const scoped = tools.filter(item => allowed(item.product, 'write'))
  return unique([
    ...direct.map(endpoint => desktopOperation(undefined, undefined, endpoint)),
    ...scoped.map(tool => tool.product),
  ]).map(item => item.id).sort()
}
