/** Stages the tracked Media Desk bundle with Desktop's authenticated Fetch transport. */
import { execFileSync } from 'node:child_process'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/**
 * Apply the pinned compatibility patch and adapt the vendored Client build.
 * @param {string} destination - Empty staging path for the package.
 */
export function prepareMediaDesk(destination) {
  cpSync(resolve(import.meta.dirname, '../../desktop-tauri/product/media-desk'), destination, { recursive: true })
  const patch = join(import.meta.dirname, 'media-desk-dsh-0.3.patch')
  execFileSync('git', ['apply', '--no-index', patch], { cwd: destination })

  // The tracked package carries its built Client. Keep these three URL writes
  // tied to that exact input so a publisher upgrade cannot silently miss one.
  const manifestFile = join(destination, 'package.json')
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
  manifest.dsh.client.external = ['react']
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`)

  const clientFile = join(destination, 'dist/client.js')
  let client = readFileSync(clientFile, 'utf8')
  const locations = [
    ['var Qt="media-desk/"', 'var Qt="/api/media-desk?resource="'],
    ['fetch(Qt+e,', 'fetch(Qt+e.replace("?", "&"),'],
    ['fetch("media-desk/version",', 'fetch(Qt+"version",'],
  ]
  for (const [from, to] of locations) {
    if (client.split(from).length !== 2) throw new Error(`Media Desk Client no longer has exactly one ${from}`)
    client = client.replace(from, to)
  }
  writeFileSync(clientFile, client)
}
