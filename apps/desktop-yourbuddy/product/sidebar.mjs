/** Stage the DSH 0.3 edition of Better Sidebar and its lazy editor, locale, terminal and Mermaid assets. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { unpackRelease } from './release-package.mjs'

/**
 * Use the same React renderer as the Desktop client for every sidebar tab.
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
  // The conversation header now ends at the window edge. The old anchor
  // would cover the macOS navigation controls when the workbench is open.
  const entry = join(directory, 'lib/client.js')
  const source = readFileSync(entry, 'utf8')
  const anchor = 'left: rect.left - GAP - BUTTON_SIZE'
  if (source.split(anchor).length !== 2) throw new Error('Better Sidebar bottom toggle anchor changed')
  writeFileSync(entry, source.replace(anchor, 'left: window.innerWidth - 12 - BUTTON_SIZE'))
}
