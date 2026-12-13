/** Fetches pinned plugin releases during assembly so the installed app works offline. */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * Extract an npm release into a package staging directory.
 * @param {string} specifier - Package name with an exact published version.
 * @param {string} directory - Destination for the package contents.
 */
export function unpackRelease(specifier, directory) {
  const scratch = mkdtempSync(join(tmpdir(), 'yourbuddy-plugin-'))
  try {
    const archive = execFileSync('npm', ['pack', specifier, '--prefer-offline', '--silent', '--ignore-scripts'], {
      cwd: scratch,
      encoding: 'utf8',
    }).trim()
    mkdirSync(directory, { recursive: true })
    execFileSync('tar', ['-xzf', join(scratch, archive), '--strip-components=1', '-C', directory])
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
