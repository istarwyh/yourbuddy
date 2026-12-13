/** Offline exercises of the release-note signature and the private-to-public GitHub transition. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, generateKeyPairSync, verify } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { publishRelease, signedNotes } from './release.mjs'

const version = '0.5.10'
const dmg = 'yourbuddy-desktop-0.5.10-mac-arm64.dmg'
const source = 'a'.repeat(40)
const bytes = Buffer.from('offline test disk image')
const metadata = { version, size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
const { privateKey, publicKey } = generateKeyPairSync('ed25519')

test('signing from outside a checkout prints the measured DMG and a verifiable update without publishing', async t => {
  const temp = await mkdtemp(join(tmpdir(), 'yourbuddy-sign-'))
  t.after(() => rm(temp, { recursive: true, force: true }))
  await writeFile(join(temp, dmg), bytes)
  await writeFile(join(temp, 'notes.md'), 'Single DMG @SIZE@ @HASH@\n')
  await writeFile(join(temp, 'private.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
  const script = fileURLToPath(new URL('./release.mjs', import.meta.url))
  const notes = execFileSync(process.execPath, [script, version, dmg, 'notes.md', '--key', 'private.pem'], {
    cwd: temp, env: { PATH: temp }, encoding: 'utf8',
  })
  const [line, , comment] = notes.split('\n')
  assert.equal(line, `Single DMG ${metadata.size} ${metadata.sha256}`)
  const [, payload, signature] = /^<!-- yourbuddy-desktop-v1 (\S+)\.(\S+) -->$/u.exec(comment)
  const message = Buffer.from(payload, 'base64')
  assert.equal(message.toString(), JSON.stringify(metadata))
  assert.equal(verify(null, message, publicKey, Buffer.from(signature, 'base64')), true)
  assert.throws(() => signedNotes(notes, metadata, privateKey), /previous update metadata/u)
})

test('promotion checks the exact draft asset and declines stale releases', () => {
  const body = signedNotes('Changes', metadata, privateKey)
  const publish = ({ corrupt = false, advanced = false, existing = false } = {}) => {
    let draft
    const gh = ([command, route, method, verb], input) => {
      if (command === 'release') {
        assert.deepEqual([route, method, verb], ['upload', draft.tag_name, dmg])
        draft.assets = [{ name: dmg, digest: corrupt ? 'sha256:wrong' : 'sha256:' + metadata.sha256, size: metadata.size, state: 'uploaded' }]
        return ''
      }
      assert.equal(command, 'api')
      const path = route.replace('repos/istarwyh/yourbuddy/', '')
      if (path === 'git/commits/' + source) return JSON.stringify({ sha: source })
      if (path === 'releases/latest') {
        if (draft?.draft === false) return JSON.stringify(draft)
        return JSON.stringify({ tag_name: advanced && draft ? 'yourbuddy-electron-v0.5.11' : 'yourbuddy-electron-v0.5.9' })
      }
      if (path === 'git/matching-refs/tags/yourbuddy-electron-v0.5.10') return '[]'
      if (path === 'releases?per_page=100') return existing ? 'yourbuddy-electron-v0.5.10\n' : ''
      if (path === 'releases' && verb === 'POST') {
        assert.ok(!existing)
        draft = { ...JSON.parse(input), id: 13, prerelease: false, html_url: 'https://example.invalid/latest' }
        assert.equal(draft.draft, true)
      } else if (path === 'releases/13' && verb === 'PATCH') {
        assert.ok(!corrupt && !advanced)
        assert.deepEqual(JSON.parse(input), { draft: false, make_latest: 'true' })
        draft.draft = false
      } else if (path === 'git/ref/tags/yourbuddy-electron-v0.5.10') {
        return JSON.stringify({ object: { sha: source } })
      } else assert.deepEqual([path, verb], ['releases/13', 'GET'])
      return JSON.stringify(draft)
    }
    return publishRelease({ dmg, body, source, ...metadata }, gh)
  }
  assert.equal(publish(), 'https://example.invalid/latest')
  assert.throws(() => publish({ existing: true }), /already exists/u)
  assert.throws(() => publish({ advanced: true }), /Refusing to replace Latest/u)
  assert.throws(() => publish({ corrupt: true }), /DMG digest/u)
})
