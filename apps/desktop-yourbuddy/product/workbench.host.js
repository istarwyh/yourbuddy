/** The Loader exposes this entry's volatile fields to the profile's shared settings form. */
import { createHostNetworkProxyRoute } from '../../desktop-tauri/product/personal-workbench/src/host-network-proxy.ts'
export { WorkbenchSettingsSchema as Config } from '../../desktop-tauri/product/personal-workbench/src/settings.ts'

/** The active Host probe uses this profile's authenticated Web server. */
export const inject = ['webServer']

/**
 * Keep the current Host's network result distinct from the proposed settings.
 * @param {object} ctx - Desktop Host plugin context.
 */
export function apply(ctx) {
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
