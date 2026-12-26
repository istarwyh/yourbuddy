/** Callback timers use the Worker globals installed after the module graph loads. */

/**
 * Schedule a callback in its registration context.
 * @param callback - Function to invoke once.
 * @param delay - Milliseconds before invocation.
 * @param args - Values passed to the callback.
 * @returns The Worker timeout handle.
 */
export function setTimeout<T extends unknown[]>(
  callback: (...args: T) => void,
  delay?: number,
  ...args: T
): ReturnType<typeof globalThis.setTimeout> {
  return globalThis.setTimeout(callback, delay, ...args)
}

/**
 * Cancel a pending callback.
 * @param handle - Handle returned by setTimeout.
 */
export function clearTimeout(handle: ReturnType<typeof globalThis.setTimeout>): void {
  globalThis.clearTimeout(handle)
}

/** Callback timer methods available to default imports of `node:timers`. */
export default { setTimeout, clearTimeout }
