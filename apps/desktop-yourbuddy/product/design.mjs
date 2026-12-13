/** Reuse the bundled Design editor, host integration and notices from the YourBuddy distribution. */
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { unpackRelease } from './release-package.mjs'

const product = resolve(import.meta.dirname, '../../desktop-tauri/product')
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, manifest) => writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)

/**
 * Stage the adapter bundle and its two pinned dependencies with the desktop API patches.
 * @param {string} directory - Destination for dsh-yourbuddy-design.
 * @param {string} upstream - Pinned DSH checkout.
 * @returns {string[]} Sibling package directories to include in the product archive.
 */
export function prepareDesign(directory, upstream) {
  cpSync(join(product, 'claude-design-adapter'), directory, {
    recursive: true,
    filter: file => !file.endsWith('.test.mjs'),
  })
  execFileSync('git', ['apply', '--no-index', join(import.meta.dirname, 'design-adapter-dsh-0.3.patch')], { cwd: directory })
  const file = join(directory, 'package.json')
  const adapter = read(file)
  adapter.peerDependencies['@deepseek-ai/dsh-tools'] = read(join(upstream, 'packages/core/tools/package.json')).version
  adapter.peerDependencies['@deepseek-ai/schemastery'] = read(join(upstream, 'vendor/schemastery/package.json')).version
  write(file, adapter)
  const sources = read(join(directory, 'UPSTREAM.json'))
  return sources.packages.map(({ name, version }) => {
    const cwd = join(dirname(directory), name)
    unpackRelease(`${name}@${version}`, cwd)
    const patch = join(product, 'patches', `${name}-${version}-yourbuddy.patch`)
    execFileSync('git', ['apply', '--no-index', patch], { cwd })
    const desktopPatch = name === 'dsh-claude-artifacts' ? 'design-dsh-0.3.patch' : 'design-skill-dsh-0.3.patch'
    execFileSync('git', ['apply', '--no-index', join(import.meta.dirname, desktopPatch)], { cwd })
    if (name === 'dsh-claude-artifacts') {
      const manifest = read(join(cwd, 'package.json'))
      manifest.dsh.client.external = ['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives/client']
      write(join(cwd, 'package.json'), manifest)
    }
    return cwd
  })
}
