/** Stage the Library and its runtime dependencies for DSH Desktop. */
import { execFileSync } from 'node:child_process'
import { cpSync, globSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { verifySkill } from './skill.mjs'

const product = resolve(import.meta.dirname, '../../desktop-tauri/product')
const skillRoot = 'app.asar.unpacked/dsh/node_modules/dsh-oil-creator/skills'

/** Verify the product entry and reject stale copies left by a cached Creator bundle. */
export function verifyCreatorSkills(resources, commit) {
  verifySkill(resources, commit)
  if (globSync('**/SKILL.md', { cwd: join(resources, skillRoot) }).length) {
    throw new Error('Old product skill entries in Creator. Run --refresh-product.')
  }
}

/**
 * Install the Library as a desktop panel with its inspector and credential settings.
 * @param {string} directory - Staged Oil Creator package.
 * @param {string} upstream - Pinned DSH checkout.
 */
export function prepareCreator(directory, upstream) {
  cpSync(join(product, 'oil-creator'), directory, { recursive: true })
  execFileSync('git', ['apply', '--no-index', join(import.meta.dirname, 'creator-dsh-0.3.patch')], { cwd: directory })
  execFileSync('git', ['apply', '--no-index', join(import.meta.dirname, 'creator-product.patch')], { cwd: directory })
  for (const path of globSync('skills/**/SKILL.md', { cwd: directory })) rmSync(join(directory, path))
  const file = join(directory, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const dependency = path => JSON.parse(readFileSync(join(upstream, path, 'package.json'), 'utf8'))
  const host = dependency('packages/core/tools').version
  const client = manifest.dsh.client
  client.inject = [
    '@deepseek-ai/dsh-api-remotes',
    '@deepseek-ai/dsh-api-workspace-files',
    '@deepseek-ai/dsh-client-connection',
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-input-trigger',
    '@deepseek-ai/dsh-client-ui-layout',
    '@deepseek-ai/dsh-client-ui-primitives',
    '@deepseek-ai/dsh-client-ui-renderer',
    '@deepseek-ai/dsh-client-ui-sidebar',
    '@deepseek-ai/dsh-client-ui-sidebar-right',
    '@deepseek-ai/dsh-client-ui-workspace',
  ]
  client.external = ['react', 'react/jsx-runtime', '@deepseek-ai/dsh-client-ui-primitives/client']
  manifest.dependencies['@deepseek-ai/schemastery'] = dependency('vendor/schemastery').version
  manifest.peerDependencies = {
    '@deepseek-ai/cordis': dependency('vendor/cordis').version,
    '@deepseek-ai/dsh-error': host,
    '@deepseek-ai/dsh-tools': host,
    '@deepseek-ai/dsh-typert-protocol': host,
    ...Object.fromEntries(client.inject.map(name => [name, host])),
    react: dependency('packages/client/ui-renderer').devDependencies.react,
  }
  cpSync(join(import.meta.dirname, 'creator-drafts.mjs'), join(directory, 'lib/creator-drafts.mjs'))
  manifest.files.push('YOURBUDDY_UPSTREAM.json', 'lib/creator-drafts.mjs')
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}
