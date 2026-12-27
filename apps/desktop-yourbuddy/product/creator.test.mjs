/** Exercise the staged publishing skills without a browser or WeChat account. */
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { prepareCreator, verifyCreatorSkills } from './creator.mjs'

test('a refreshed Creator package carries the reviewed instructions and a stale package fails the build', t => {
  const resources = mkdtempSync(join(tmpdir(), 'yourbuddy-creator-'))
  t.after(() => rmSync(resources, { recursive: true, force: true }))
  const directory = join(resources, 'app.asar.unpacked/dsh/node_modules/dsh-oil-creator')
  prepareCreator(directory, resolve(import.meta.dirname, '../../..'))
  verifyCreatorSkills(resources)

  const file = join(directory, 'skills/wechat-publisher/SKILL.md')
  const instructions = readFileSync(file, 'utf8')
  assert.match(instructions, /保留全文/u)
  assert.match(instructions, /复用现有草稿/u)
  assert.match(instructions, /手机预览并取得用户明确确认/u)
  writeFileSync(file, '从原文中只取前 6000 字。\n')
  assert.throws(() => verifyCreatorSkills(resources), /wechat-publisher.*--refresh-product/u)
})
