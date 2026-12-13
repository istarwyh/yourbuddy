/** Start a user-requested login using the packaged CLI, keeping device codes out of logs and settings. */
import { spawn } from 'node:child_process'
import { stripVTControlCharacters } from 'node:util'

/**
 * Return the one-time code only to the active loopback login request.
 * @param {string} command - Codex CLI path.
 * @param {'browser'|'device'} mode - Selected sign-in method.
 * @param {AbortSignal} signal - Active provider lifetime.
 * @returns {Promise<{started: true, deviceCode?: string}>} Login start and optional CLI pairing code.
 */
export function startLogin(command, mode, signal) {
  const device = mode === 'device'
  return new Promise((resolve, reject) => {
    const child = spawn(command, device ? ['login', '--device-auth'] : ['login'], {
      stdio: device ? ['ignore', 'pipe', 'pipe'] : 'ignore',
      signal,
    })
    const timer = setTimeout(() => {
      child.kill()
      reject(new Error('Codex login timed out before the authorization prompt.'))
    }, 30000)
    function finish(error, deviceCode) {
      clearTimeout(timer)
      if (error) reject(error)
      else resolve({ started: true, ...(deviceCode ? { deviceCode } : {}) })
    }
    child.once('error', error => finish(error))
    if (!device) {
      child.once('spawn', () => finish())
      return
    }
    let output = ''
    function readPrompt(chunk) {
      output = (output + chunk).slice(-4096)
      const clean = stripVTControlCharacters(output)
      const code = /https:\/\/auth\.openai\.com\/codex\/device\b[\s\S]*?^\s*([A-Z0-9]{4}-[A-Z0-9]{4})\s*$/m.exec(clean)?.[1]
      if (code) {
        finish(undefined, code)
        output = ''
        child.stdout.off('data', readPrompt)
        child.stderr.off('data', readPrompt)
      }
    }
    child.stdout.on('data', readPrompt)
    child.stderr.on('data', readPrompt)
    child.once('close', () => finish(new Error('Codex did not return a device code. Try browser login.')))
  })
}
