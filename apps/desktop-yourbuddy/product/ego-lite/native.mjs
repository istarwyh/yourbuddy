/** Resolve the CLI registered by Ego Lite and load the SDK matching the shipped plugin. */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)

/** Absolute SDK path shared by the Electron Host and the native executable. */
export const sdk = fileURLToPath(new URL('../../runtime/ego-browser/dist/out/index.js', import.meta.url))
  .replace('/app.asar/', '/app.asar.unpacked/')

/**
 * Discover the app separately from the command registered during onboarding.
 * @param {string} home - Current macOS home directory.
 * @returns {{app?: string, cli?: string}} Installed components.
 */
export function discover(home = homedir()) {
  const cli = [join(home, '.local/bin/ego-browser'), join(home, '.local/share/ego/active_version_dir/Helpers/ego-browser'),
    '/opt/homebrew/bin/ego-browser', '/usr/local/bin/ego-browser'].find(path => existsSync(path))
  const app = [join(home, 'Applications/ego lite.app'), '/Applications/ego lite.app'].find(path => existsSync(path))
  return { cli, app }
}

/** @returns {NodeJS.ProcessEnv} The host environment without Electron or bundled Chrome launch options. */
export function nativeEnv() {
  const env = { ...process.env }
  for (const key of Object.keys(env)) {
    if (key.startsWith('EGO_LINUX_') || ['ELECTRON_RUN_AS_NODE', 'EGO_ISOLATE_SPACES', 'NODE_OPTIONS'].includes(key)) delete env[key]
  }
  return env
}

/**
 * Exercise the task-space API before committing to a browser. No page is created or selected.
 * @param {string} cli - Registered native command.
 * @param {AbortSignal} [signal] - Cancel with the requesting tool when supplied.
 * @returns {Promise<boolean>} Whether the SDK can talk to the running app.
 */
export async function probe(cli, signal) {
  const script = 'if (Array.isArray(await taskSpaces.list())) console.log("YB_EGO_READY")'
  const { stdout, stderr } = await run(cli, ['nodejs', '--sdk-path', sdk, '-e', script],
    { env: nativeEnv(), signal, timeout: 10000 })
  return /^YB_EGO_READY\r?$/m.test(stdout + '\n' + stderr)
}
