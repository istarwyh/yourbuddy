/** Stage the DSH 0.3 edition of Better Sidebar and its lazy editor, locale, terminal and Mermaid assets. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unpackRelease } from './release-package.mjs'

/**
 * Bind Better Sidebar to the Desktop renderer and the pinned plugin manager API.
 * @param {string} directory - Destination for the upstream package.
 * @param {string} upstream - Pinned DSH checkout.
 */
export function prepareSidebar(directory, upstream) {
  unpackRelease('dsh-better-sidebar@0.34.0', directory)
  const file = join(directory, 'package.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const renderer = JSON.parse(readFileSync(join(upstream, 'packages/client/ui-renderer/package.json'), 'utf8'))
  for (const name of ['react', 'react-dom']) manifest.peerDependencies[name] = renderer.devDependencies[name]
  manifest.dsh.client.external = [
    'react', 'react/jsx-runtime', 'react-dom', 'react-dom/client',
    '@deepseek-ai/dsh-client-ui-primitives/client',
  ]
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`)
  const entry = join(directory, 'lib/client.js')
  let source = readFileSync(entry, 'utf8')
  const replacements = [
    // Keep the bottom toggle clear of macOS navigation when the workbench is open.
    ['left: rect.left - GAP - BUTTON_SIZE', 'left: window.innerWidth - 12 - BUTTON_SIZE'],
    ['await manager.listBundles()', 'await manager.listBundles({ names: [OFFICIAL_SIDECHAT_PLUGIN_ID] })'],
    // A missing catalog entry can carry both an install target and an enabled preference.
    [
      'const installed = bundles.find((bundle) => bundle.name === OFFICIAL_SIDECHAT_PLUGIN_ID);',
      'const listing = bundles.find((bundle) => bundle.name === OFFICIAL_SIDECHAT_PLUGIN_ID);\n' +
      'const installed = listing?.availability === "missing" ? void 0 : listing;',
    ],
    ['const target = installed === void 0 ? void 0 : installed.installTarget;', 'const target = listing?.installTarget;'],
  ]
  for (const [anchor, replacement] of replacements) {
    if (source.split(anchor).length !== 2) throw new Error(`Better Sidebar anchor changed: ${anchor}`)
    source = source.replace(anchor, replacement)
  }
  writeFileSync(entry, source)
}
