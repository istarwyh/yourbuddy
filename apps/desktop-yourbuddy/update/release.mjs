/** Sign the single Apple Silicon DMG and optionally publish it through a GitHub draft. */
import { execFileSync } from 'node:child_process'
import { createHash, createPrivateKey, createPublicKey, sign } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import { access, mkdtemp, readFile, rmdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { gt } from 'semver'
import { verifyCreatorSkills } from '../product/creator.mjs'

const repository = 'istarwyh/yourbuddy'
const endpoint = `https://api.github.com/repos/${repository}/releases/latest`
const stable = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/u
const marker = '<!-- yourbuddy-desktop-v1 '
const filename = version => `yourbuddy-desktop-${version}-mac-arm64.dmg`

/**
 * Append the exact bytes authenticated by the desktop updater to the release body.
 * @param {string} notes - Human-readable release notes.
 * @param {{version: string, size: number, sha256: string}} artifact - Version and measured DMG.
 * @param {import('node:crypto').KeyObject} privateKey - Ed25519 signing key.
 * @returns {string} Markdown with a single signed metadata line.
 */
export function signedNotes(notes, { version, size, sha256 }, privateKey) {
  if (!notes.trim() || notes.includes(marker)) throw new Error('Supply release notes without previous update metadata')
  if (!stable.test(version) || !Number.isSafeInteger(size) || size < 1 || !/^[0-9a-f]{64}$/u.test(sha256)) {
    throw new Error('Expected a stable release version, DMG byte count and lowercase SHA-256')
  }
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('Use the YourBuddy Ed25519 update key')
  const payload = Buffer.from(JSON.stringify({ version, size, sha256 }))
  const signature = sign(null, payload, privateKey).toString('base64')
  return `${notes.trimEnd()}\n\n${marker}${payload.toString('base64')}.${signature} -->\n`
}

async function measure(dmg, version) {
  const hash = createHash('sha256')
  let size = 0
  for await (const chunk of createReadStream(dmg)) {
    hash.update(chunk)
    size += chunk.length
  }
  return { version, size, sha256: hash.digest('hex') }
}

/**
 * Check that the mounted application can receive the next published update.
 * @param {string} dmg - Absolute path to the candidate image.
 * @param {string} version - Stable version from the release command.
 * @param {string} publicKey - Release public key in PEM format.
 * @param {string} source - Commit selected for the release tag.
 */
export async function inspectImage(dmg, version, publicKey, source) {
  const volume = await mkdtemp(join(tmpdir(), 'yourbuddy-release-'))
  try {
    execFileSync('/usr/bin/hdiutil', ['attach', dmg, '-readonly', '-nobrowse', '-mountpoint', volume])
    try {
      const app = join(volume, 'YourBuddy Desktop.app')
      const contents = join(app, 'Contents')
      const resources = join(contents, 'Resources')
      execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
      const plist = key => execFileSync('/usr/bin/plutil', ['-extract', key, 'raw', join(contents, 'Info.plist')], { encoding: 'utf8' }).trim()
      if (plist('CFBundleIdentifier') !== 'io.github.istarwyh.yourbuddy.desktop' || plist('CFBundleShortVersionString') !== version) {
        throw new Error('The mounted application does not match this release')
      }
      await access(join(resources, 'yourbuddy-swap'), constants.X_OK)
      verifyCreatorSkills(resources, source)
      const pkg = JSON.parse(execFileSync(join(contents, 'MacOS/YourBuddy Desktop'), [
        '-p', 'require("node:fs").readFileSync(process.argv[1], "utf8")', join(resources, 'app.asar/package.json'),
      ], { encoding: 'utf8', env: { ELECTRON_RUN_AS_NODE: '1', PATH: '/usr/bin:/bin' } }))
      if (pkg.version !== version || pkg.yourbuddyLocalBuild === true || pkg.yourbuddyAutoUpdate !== true
        || pkg.yourbuddyDmgUpdate?.endpoint !== endpoint || pkg.yourbuddyDmgUpdate.publicKey.trim() !== publicKey.trim()) {
        throw new Error('The packaged update settings do not match the production feed and signing key')
      }
    } finally {
      execFileSync('/usr/bin/hdiutil', ['detach', volume])
    }
  } finally {
    await rmdir(volume)
  }
}

/**
 * Stage one new tag and promote its draft only while both the tag and Latest remain eligible.
 * @param {object} candidate - Local file, signed release notes, source SHA and measured artifact.
 * @param {Function} gh - Synchronous GitHub CLI runner receiving an argument list and optional JSON input.
 * @returns {string} URL of the published GitHub release.
 */
export function publishRelease({ dmg, body, source, version, size, sha256 }, gh) {
  const tag = `yourbuddy-electron-v${version}`
  const api = (path, method = 'GET', payload) => JSON.parse(gh(
    ['api', `repos/${repository}/${path}`, '--method', method, ...payload ? ['--input', '-'] : []],
    JSON.stringify(payload),
  ))
  const eligible = () => {
    const latest = api('releases/latest')
    const previous = latest.tag_name.replace(/^yourbuddy-electron-v/u, '')
    if (!stable.test(previous) || !gt(version, previous)) throw new Error(`Refusing to replace Latest ${latest.tag_name} with ${tag}`)
    if (api(`git/matching-refs/tags/${tag}`).some(entry => entry.ref === `refs/tags/${tag}`)) {
      throw new Error(`Release tag already exists: ${tag}`)
    }
  }
  const matches = (release, draft) => {
    const [asset] = release.assets
    if (release.tag_name !== tag || release.draft !== draft || release.prerelease || release.body.trimEnd() !== body.trimEnd()
      || release.assets.length !== 1 || asset.name !== filename(version) || asset.state !== 'uploaded'
      || asset.size !== size || asset.digest !== `sha256:${sha256}`) {
      throw new Error(`Unexpected ${draft ? 'draft' : 'published'} release or DMG digest for ${tag}`)
    }
  }
  if (!/^[0-9a-f]{40}$/u.test(source) || api(`git/commits/${source}`).sha !== source) {
    throw new Error('Publish from a commit available on the release repository')
  }
  eligible()
  const names = gh(['api', `repos/${repository}/releases?per_page=100`, '--paginate', '--jq', '.[].tag_name'])
  if (names.split(/\r?\n/u).includes(tag)) throw new Error(`A release or draft already exists for ${tag}`)
  const draft = api('releases', 'POST', {
    tag_name: tag, target_commitish: source, name: `YourBuddy Desktop ${version}`, draft: true, body,
  })
  const path = `releases/${draft.id}`
  gh(['release', 'upload', tag, dmg, '--repo', repository])
  const staged = api(path)
  matches(staged, true)
  if (staged.target_commitish !== source) throw new Error('The draft targets another commit')
  eligible()
  api(path, 'PATCH', { draft: false, make_latest: 'true' })
  const latest = api('releases/latest')
  matches(latest, false)
  if (latest.id !== draft.id || api(`git/ref/tags/${tag}`).object.sha !== source) throw new Error('Unexpected published release or source commit')
  return latest.html_url
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { key: { type: 'string' }, publish: { type: 'boolean' }, commit: { type: 'string' } },
  })
  const [version, image, notesFile] = positionals
  if (!values.key || positionals.length !== 3 || !stable.test(version) || basename(image) !== filename(version)) {
    throw new Error('Usage: node release.mjs X.Y.Z yourbuddy-desktop-X.Y.Z-mac-arm64.dmg notes.md --key <private.pem> [--publish] [--commit <sha>]')
  }
  const dmg = resolve(image)
  const metadata = await measure(dmg, version)
  const notes = (await readFile(notesFile, 'utf8')).replaceAll('@SIZE@', String(metadata.size)).replaceAll('@HASH@', metadata.sha256)
  const key = createPrivateKey(await readFile(values.key))
  const body = signedNotes(notes, metadata, key)
  if (!values.publish) {
    process.stdout.write(body)
    return
  }
  const publicKey = await readFile(new URL('./public.pem', import.meta.url), 'utf8')
  if (!createPublicKey(key).equals(createPublicKey(publicKey))) throw new Error('The supplied signing key does not match public.pem')
  const source = values.commit ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  await inspectImage(dmg, version, publicKey, source)
  const gh = (args, input) => execFileSync('gh', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] })
  console.log(publishRelease({ dmg, body, source, ...metadata }, gh))
}

if (import.meta.main) await main()
