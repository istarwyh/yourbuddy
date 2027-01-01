/** Resolve the Desktop error peer from source for the unbuilt Node test suite. */
import { registerHooks } from 'node:module'

const hooks = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@deepseek-ai/dsh-error') {
      return next(new URL('../../../../packages/util/error/src/index.ts', import.meta.url).href, context)
    }
    return next(specifier, context)
  },
})

export const { HarnessError } = await import('@deepseek-ai/dsh-error')
export const { WeChatError } = await import('./errors.mjs')
export const { dispatch, serveCli } = await import('./host.mjs')
export const { toolOperations } = await import('./tools.mjs')
hooks.deregister()
