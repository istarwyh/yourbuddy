/** Restore the conversation when the active session needs attention. */

/**
 * Follow the main session independently of temporary global panels.
 * @param {object} ctx - Workbench client context.
 * @returns {() => void} Release all subscriptions and pending frame callbacks.
 */
export function observeSessionAttention(ctx) {
  const current = ctx.uiSession.adapter.current
  const status = ctx.uiSession.sessionStatus
  const sidebar = ctx.sidebarRight
  let sessionId = current.getSnapshot().key
  let pendingKey
  let disposeEvents
  let frame

  const reveal = () => {
    if (sessionId === undefined || sidebar.mounted.getSnapshot() !== sessionId) return
    // The native action docks a wide pane and collapses an auto-fullscreen pane without closing tabs.
    if (sidebar.isFullscreen()) sidebar.exitFullscreen()
  }
  const pending = () => status.getSnapshot().get(sessionId)?.pendingInteraction?.key
  const bindEvents = () => {
    disposeEvents?.()
    const source = sessionId === undefined ? undefined : ctx.sessions.binding(sessionId)?.eventSource
    pendingKey = pending()
    disposeEvents = source?.subscribe(() => {
      const { change } = source.getSnapshot()
      if (change?.kind === 'append' && change.entries.some(entry =>
        entry.type === 'event' && entry.event.type === 'turn/end')) reveal()
    })
  }

  bindEvents()
  const disposeSession = current.subscribe(() => {
    const next = current.getSnapshot().key
    const changed = next !== sessionId
    sessionId = next
    bindEvents()
    if (!changed) return
    // Let the incoming session mount its own persisted docking state before reading it.
    if (frame !== undefined) cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      frame = undefined
      reveal()
    })
  })
  const disposePending = status.subscribe(() => {
    const next = pending()
    if (next !== undefined && next !== pendingKey) reveal()
    pendingKey = next
  })
  return () => {
    disposePending()
    disposeSession()
    disposeEvents?.()
    if (frame !== undefined) cancelAnimationFrame(frame)
  }
}
