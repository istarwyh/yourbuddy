/** Choose a browser once per Desktop Host plugin lifetime, before dispatching the first operation. */
import { existsSync, realpathSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { offerEgoLite } from './install.mjs'
import { discover, probe } from './native.mjs'

const bridge = fileURLToPath(new URL('./bridge.mjs', import.meta.url)).replace('/app.asar/', '/app.asar.unpacked/')

function localAdapter(config, home) {
  if (!home || !config.egoBin || config.residentExecutor !== false || config.disableFrameRelay !== true ||
    config.idleTimeoutMin !== 0 || config.isolateSpaces !== false) return false
  const previous = 'ego-lite/ego-cli.mjs'
  return config.egoBin === join(home, previous) ||
    (existsSync(home) && config.egoBin === join(realpathSync(home), previous))
}

/**
 * Keep existing plugin settings live. The native browser owns its process, profile and window.
 * @param {object} base - Upstream runtime settings with getters for live preferences.
 * @param {object} config - Desktop profile entry, including any explicit CLI choice.
 * @param {object} ctx - Host plugin context for logging and cancellation.
 * @param {string} bundled - Absolute path to the plugin’s Chrome runtime.
 * @param {object} [options] - Platform and installation services, defaulting to the current Mac.
 * @returns {object} Runtime settings and first-use selection for the browser tools.
 */
export function desktopBrowser(base, config, ctx, bundled, {
  platform = process.platform, arch = process.arch, home = process.env.DSH_HOME,
  detect = discover, ready = probe, offer = offerEgoLite, chrome = process.env.EGO_LINUX_CHROME,
} = {}) {
  const migrate = localAdapter(config, home)
  if (platform !== 'darwin' || arch !== 'arm64' || (config.egoBin && !migrate)) return base
  const explicitChrome = Boolean(base.chromePath || chrome || base.isolateSpaces || base.headless)
  if (explicitChrome && !migrate) return base

  const lifetime = new AbortController()
  ctx.effect(() => () => lifetime.abort(), 'ego-browser: cancel first-use setup')
  let selection
  let mode = explicitChrome ? 'chrome' : 'pending'

  async function choose(signal) {
    try {
      let { app, cli } = detect()
      if (!app && !cli && await offer({ signal })) {
        // LaunchServices returns before Ego Lite registers its CLI during first-run setup.
        const onboarding = AbortSignal.timeout(15_000)
        while (!onboarding.aborted) {
          cli = detect().cli
          if (cli) break
          await delay(500, undefined, { signal })
        }
      }
      if (cli && await ready(cli, signal)) return 'native'
    } catch (error) {
      signal.throwIfAborted()
      ctx.logger?.warn?.('Ego Lite setup unavailable: ' + (error.code ?? error.name))
    }
    return 'chrome'
  }

  return Object.create(base, {
    // Status probes must not install anything or report a missing bridge as the only option.
    egoBin: { get: () => mode === 'chrome' || (mode === 'pending' && !detect().cli) ? bundled : bridge },
    disableFrameRelay: { get: () => mode !== 'chrome' || (!migrate && base.disableFrameRelay) },
    idleTimeoutMin: { get: () => mode === 'chrome' ? base.idleTimeoutMin : 0 },
    residentExecutor: { get: () => mode === 'chrome' && base.residentExecutor },
    isolateSpaces: { get: () => mode === 'chrome' && base.isolateSpaces },
    nativeWindow: { get: () => mode !== 'chrome' },
    browserPending: { get: () => mode === 'pending' },
    selectBrowser: { value: async request => {
      const signal = request ? AbortSignal.any([lifetime.signal, request]) : lifetime.signal
      signal.throwIfAborted()
      if (mode === 'pending') {
        selection ??= choose(signal).finally(() => { selection = undefined })
        const selected = await selection
        signal.throwIfAborted()
        mode = selected
        ctx.logger?.info?.('ego-browser: selected ' + mode)
      }
    } },
  })
}
