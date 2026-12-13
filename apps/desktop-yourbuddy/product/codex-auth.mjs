/** Prepare the tracked Codex Auth bundle for the Apple Silicon Desktop runtime. */
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Use the CLI already included with the Codex subagent for the GPT Auth login UI.
 * @param {string} directory - Empty staging path for the bundle.
 * @param {string} upstream - Pinned DeepSeek Harness source checkout.
 */
export function prepareCodexAuth(directory, upstream) {
  cpSync(resolve(import.meta.dirname, '../../desktop-tauri/product/dsh-codex-auth'), directory, { recursive: true })
  cpSync(join(import.meta.dirname, 'codex-auth-login.mjs'), join(directory, 'lib/yourbuddy-login.js'))
  const patch = join(import.meta.dirname, 'codex-auth-dsh-0.3.patch')
  execFileSync('git', ['apply', '--no-index', patch], { cwd: directory })

  const readManifest = root => JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const manifest = readManifest(directory)
  const hostVersion = readManifest(upstream).version
  const subagent = readManifest(join(upstream, 'packages/subagent/subagent-codex'))
  manifest.dependencies['@openai/codex'] = subagent.dependencies['@openai/codex']
  for (const name of Object.keys(manifest.peerDependencies)) {
    if (name.startsWith('@deepseek-ai/dsh-')) manifest.peerDependencies[name] = hostVersion
  }
  // Client modules share the Web renderer's React.
  manifest.peerDependencies.react = '^19.0.0'
  manifest.peerDependenciesMeta.react = { optional: true }
  manifest.dsh.client.external = [
    'react', 'react/jsx-runtime', 'react-dom', '@deepseek-ai/dsh-client-ui-primitives/client',
  ]
  writeFileSync(join(directory, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)
}
