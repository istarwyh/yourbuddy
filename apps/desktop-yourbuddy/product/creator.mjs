/** Stage the original Oil Creator tools, publishing skills and local Library for DSH Desktop. */
import { execFileSync } from 'node:child_process'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const product = resolve(import.meta.dirname, '../../desktop-tauri/product')

/**
 * Require the skill instructions in the app, product snapshot and plugin refresh patch to agree.
 * @param {string} resources - The built or mounted application's Contents/Resources directory.
 * @param {string} [commit] - Release commit. Local builds use the current working tree.
 */
export function verifyCreatorSkills(resources, commit) {
  const read = path => commit === undefined
    ? readFileSync(join(product, path))
    : execFileSync('git', ['cat-file', 'blob', `${commit}:apps/desktop-tauri/product/${path}`], {
      cwd: product, maxBuffer: 8 * 1024 * 1024,
    })
  const installed = join(resources, 'app.asar.unpacked/dsh/node_modules/dsh-oil-creator')
  const replay = mkdtempSync(join(tmpdir(), 'yourbuddy-skills-'))
  try {
    execFileSync('git', ['apply', '--no-index', '--include=skills/*/SKILL.md', '--whitespace=error-all'], {
      cwd: replay, input: read('patches/oil-creator-yourbuddy.patch'),
    })
    for (const name of ['oil-video-article', 'video-publisher', 'wechat-publisher']) {
      const path = `skills/${name}/SKILL.md`
      const expected = read(`oil-creator/${path}`)
      if (!readFileSync(join(replay, path)).equals(expected)) {
        throw new Error(`Update oil-creator-yourbuddy.patch to reproduce ${path} on plugin refresh`)
      }
      if (!readFileSync(join(installed, path)).equals(expected)) {
        throw new Error(`Packaged ${path} differs from the product snapshot. Rebuild with --refresh-product.`)
      }
    }
  } finally {
    rmSync(replay, { recursive: true, force: true })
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
  manifest.files.push('YOURBUDDY_UPSTREAM.json')
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
}
