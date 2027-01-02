/** Exercise the staged publishing skills without a browser or WeChat account. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { prepareCreator, verifyCreatorSkills } from './creator.mjs'

import { installSkill, skillFiles } from './skill.mjs'

test('a refreshed Creator package carries the reviewed instructions and a stale package fails the build', t => {
  const resources = mkdtempSync(join(tmpdir(), 'yourbuddy-creator-'))
  t.after(() => rmSync(resources, { recursive: true, force: true }))
  const directory = join(resources, 'app.asar.unpacked/dsh/node_modules/dsh-oil-creator')
  prepareCreator(directory, resolve(import.meta.dirname, '../../..'))
  installSkill(resources)
  verifyCreatorSkills(resources)

  const file = join(directory, 'skills/wechat-publisher/SKILL.md')
  assert.equal(existsSync(file), false)
  assert.equal(existsSync(join(directory, 'skills/wechat-publisher/wechat-publisher.mjs')), true)
  assert.doesNotMatch(readFileSync(join(directory, 'lib/index.js'), 'utf8'), /ctx\.skills\.register/u)
  writeFileSync(file, 'obsolete')
  assert.throws(() => verifyCreatorSkills(resources), /--refresh-product/u)
  rmSync(file)
  writeFileSync(join(resources, 'yourbuddy-cli/skills/y8/SKILL.md'), 'stale')
  assert.throws(() => verifyCreatorSkills(resources), /--refresh-product/u)
})

test('release checks recover nested domain pages from the selected Git tree', async t => {
  const root = mkdtempSync(join(tmpdir(), 'yourbuddy-release-skill-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const product = join(root, 'apps/desktop-yourbuddy/product')
  const cli = join(product, 'cli')
  mkdirSync(join(cli, 'references/sample'), { recursive: true })
  cpSync(join(import.meta.dirname, 'skill.mjs'), join(product, 'skill.mjs'))
  writeFileSync(join(cli, 'SKILL.md'), '<!-- domains -->')
  const index = join(cli, 'references/sample/index.md')
  writeFileSync(index, '# Sample\n\nInspect an episode.\n')
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
  git('init', '-q')
  git('add', 'apps')
  const tree = git('write-tree')
  const { installSkill, verifySkill } = await import(pathToFileURL(join(product, 'skill.mjs')).href)
  installSkill(root)
  writeFileSync(index, '# Unreleased\n\nWork in progress.\n')
  verifySkill(root, tree)
  assert.throws(() => verifySkill(root), /--refresh-product/u)
})

test('a new domain needs only linked experience pages and no additional skill entry', t => {
  const root = mkdtempSync(join(tmpdir(), 'yourbuddy-domain-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  cpSync(join(import.meta.dirname, 'cli'), root, { recursive: true })
  const domain = join(root, 'references/fiction')
  mkdirSync(domain)
  writeFileSync(join(domain, 'index.md'), '# Fiction\n\nRead a chapter.\n\n[Review](review.md)\n')
  assert.throws(() => skillFiles(root), /Invalid skill reference/u)
  writeFileSync(join(domain, 'review.md'), 'Use library.get to review a script.\n')
  const entry = skillFiles(root).get('SKILL.md')
  assert.match(entry, /description: .*Fiction/u)
  assert.ok(entry.includes('(references/fiction/index.md)'))
  for (const file of ['orphan.md', 'SKILL.md']) {
    writeFileSync(join(domain, file), 'unused')
    assert.throws(() => skillFiles(root), /Unreachable/u)
    rmSync(join(domain, file))
  }
})

test('a Desktop action or workflow cannot reference a missing operation', async () => {
  const { verifyReferences } = await import('./verify-product.mjs')
  const client = 'invocation("resume", request, result)'
  const methods = [{ method: 'resume', product: { id: 'episode.resume' } }]
  const tasks = [['episode.md', 'y8 episode check --session "$session" --json']]
  const ids = ['episode.resume', 'episode.check']
  verifyReferences(methods, client, ids, tasks)
  assert.throws(() => verifyReferences(methods, client, ids.slice(0, 1), tasks), /episode.check/u)
  assert.throws(() => verifyReferences([], client, ids, tasks), /Desktop method/u)
  assert.throws(() => verifyReferences([{ method: 'resume' }], client, ids, tasks), /Desktop action/u)
})

test('overwriting a shared cover changes only the selected draft and survives a resume', async t => {
  const { draftPackage } = await import('./creator-drafts.mjs')
  const { buildIdentity } = await import('../../desktop-tauri/product/oil-creator/skills/video-publisher/scripts/v2/lib/identity.mjs')
  const root = mkdtempSync(join(tmpdir(), 'yourbuddy-cover-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const videoPath = join(root, 'sample.mp4')
  const horizontal4x3Path = join(root, 'cover.png')
  writeFileSync(videoPath, 'sample')
  const prepare = (inputKey, previous, target) => draftPackage({
    root, itemKey: 'sample', inputKey, previous, target,
    payload: { videoPath, cover: { uploadCustomCover: true, horizontal4x3Path } },
  }, writeFileSync)
  const identity = result => buildIdentity(JSON.parse(readFileSync(result.packagePath, 'utf8')))
  writeFileSync(horizontal4x3Path, 'original')
  const first = await prepare('a')
  const before = await identity(first)
  writeFileSync(horizontal4x3Path, 'replacement')
  const next = await prepare('b', { ...first, inputFingerprint: 'a' }, 'bilibili')
  const after = await identity(next)
  assert.notEqual(after.coverFingerprints.bilibili, before.coverFingerprints.bilibili)
  assert.equal(after.coverFingerprints.douyin, before.coverFingerprints.douyin)
  assert.equal(after.coverFingerprints.wechat_channels, before.coverFingerprints.wechat_channels)
  assert.equal(after.contentFingerprint, before.contentFingerprint)
  assert.deepEqual(await prepare('b', { ...next, inputFingerprint: 'b' }), next)
})

test('a saved WeChat draft keeps both verification IDs in prepare and persisted inspection results', async t => {
  const root = mkdtempSync(join(import.meta.dirname, '.creator-receipt-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  prepareCreator(root, resolve(import.meta.dirname, '../../..'))
  const { TYPERT } = await import(pathToFileURL(join(root, 'lib/typert.host.js')).href)
  const project = (id, result) => {
    const method = TYPERT.invocations.find(item => item.product?.id === id)
    return method.product.project(method.result.schema.parse(result))
  }
  const article = {
    editionId: 'a'.repeat(64), mediaId: 'draft', detail: 'saved',
    status: 'blocked', blocker: { code: 'WECHAT_VERIFY_REQUIRED' },
  }
  const receipt = {
    id: 'book', selectedPlatforms: [], video: { status: 'skipped', detail: 'article only' },
    wechatOfficialAccount: article,
  }
  const first = project('publish.prepare', receipt)
  const saved = project('publish.inspect', { id: 'book', prepared: true, receipt }).receipt
  assert.deepEqual(saved, first)
  assert.equal(first.wechatOfficialAccount.editionId, article.editionId)
  assert.equal(first.wechatOfficialAccount.mediaId, article.mediaId)
  assert.equal(first.wechatOfficialAccount.blocker, article.blocker.code)
})
