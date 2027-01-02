/** Exercise the packaged CLI and Desktop under the same disposable Mac home. */
import { verifyProduct } from '../verify-product.mjs'
import { verifySkill } from '../skill.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { cp, glob, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { basename, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const [, , bundle, playwright, evidence, staged, media] = process.argv
assert(bundle && playwright, 'node smoke.mjs <YourBuddy Desktop.app> <playwright> [evidence directory] [staged DSH] [sample media folder]')
const { _electron } = createRequire(import.meta.url)(resolve(playwright))
const root = await realpath(await mkdtemp('/tmp/yb-cli-'))
const app = join(root, 'YourBuddy Desktop.app')
const launcher = join(app, 'Contents/Resources/runtime/cli/bin/y8')
const cli = join(root, '.local/bin/y8')
const skill = join(root, '.agents/skills/y8/SKILL.md')
const deny = createServer(socket => socket.destroy())
let electron

async function until(check, message, timeout = 12000) {
  const deadline = Date.now() + timeout
  do {
    const value = await check()
    if (value) return value
    await delay(200)
  } while (Date.now() < deadline)
  assert.fail(message)
}

async function workbench() {
  for (const page of electron.windows()) {
    const button = name => page.getByRole('button', { name }).first()
    const setup = button(/Add API Key|添加 API Key/)
    if (await setup.isVisible().catch(() => false)) {
      await setup.click()
      await button(/Set up later|稍后配置/).click()
    } else if (await button(/YourBuddy Help|YourBuddy 帮助/).isVisible().catch(() => false)) {
      return page
    }
  }
}

async function capture(locator, name) {
  if (!evidence) return
  await mkdir(evidence, { recursive: true })
  await locator.screenshot({ path: join(evidence, name), animations: 'disabled' })
}

try {
  execFileSync('/bin/cp', ['-cR', resolve(bundle), app])
  await mkdir(join(root, 'Movies/视频项目'), { recursive: true })
  await new Promise((resolve, reject) => deny.once('error', reject).listen(0, '127.0.0.1', resolve))
  const proxy = 'http://127.0.0.1:' + deny.address().port
  const env = {
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin' + (media ? ':/opt/homebrew/bin:/usr/local/bin' : ''),
    LANG: 'en_US.UTF-8',
    HOME: root,
    CFFIXED_USER_HOME: root,
    DSH_DESKTOP_DIAGNOSTIC_FILE: join(root, 'startup-error.log'),
    NODE_USE_ENV_PROXY: '1',
    HTTPS_PROXY: proxy,
    HTTP_PROXY: proxy,
    NO_PROXY: '127.0.0.1,localhost,::1',
  }
  const command = (args, input = '', error) => {
    const result = spawnSync(cli, [...args, '--json'], { cwd: root, env, input, encoding: 'utf8', timeout: 20000 })
    assert.ifError(result.error)
    assert.equal(result.status, error ? 1 : 0, result.stdout + result.stderr)
    const reply = JSON.parse(result.stdout)
    assert.equal(reply.ok, !error)
    assert.equal(reply.error?.code, error)
    return reply.data
  }

  const personal = join(root, '.agents/skills/local-sample/SKILL.md')
  const sample = '---\nname: local-sample\ndescription: An independent workflow.\n---\nSample\n'
  await mkdir(join(personal, '..'), { recursive: true })
  await writeFile(personal, sample)
  execFileSync(launcher, ['setup'], { cwd: root, env })
  execFileSync(launcher, ['setup'], { cwd: root, env })
  assert.equal(await readFile(personal, 'utf8'), sample)
  assert.equal(await realpath(cli), launcher)
  assert.equal(await realpath(join(root, '.local/bin/yourbuddy')), launcher)
  assert.equal(await realpath(skill), join(app, 'Contents/Resources/yourbuddy-cli/skills/y8/SKILL.md'))
  const guide = await readFile(skill, 'utf8')
  assert.match(guide, /^---\nname: y8\n/)
  assert.match(guide, /y8 capabilities --json/)
  assert.match(guide, /istarwyh\/yourbuddy\/issues/)
  verifySkill(join(app, 'Contents/Resources'))
  if (process.env.Y8_TEST_UNLINKED === '1') await rm(join(root, '.agents/skills/y8'))
  command(['capabilities'], '', 'HOST_NOT_RUNNING')

  electron = await _electron.launch({
    executablePath: join(app, 'Contents/MacOS/YourBuddy Desktop'),
    chromiumSandbox: true,
    cwd: root,
    env,
    args: ['--lang=en-US', '--proxy-server=' + proxy],
    timeout: 60000,
  })
  const page = await until(workbench, 'Onboarding did not finish', 60000)
  const paths = await electron.evaluate(({ app }) => ({ profile: process.env.DSH_HOME, userData: app.getPath('userData') }))
  assert.equal(await realpath(paths.userData), join(root, 'Library/Application Support/YourBuddy Desktop/electron-user-data'))
  assert.equal(await realpath(paths.profile), join(root, 'Library/Application Support/YourBuddy/dsh-home'))
  page.setDefaultTimeout(14000)
  await electron.evaluate(({ BrowserWindow }) => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.isVisible() && win.getBounds().width > 800) win.setSize(1350, 870)
    }
  })

  const button = name => page.getByRole('button', { name }).first()
  const ids = () => command(['capabilities']).commands.map(item => item.id)
  assert.ok(ids().includes('library.set-script'))
  await button(/^(Account menu|账号菜单)$/).click()
  await page.getByText(/^(Settings|设置)$/).first().click()
  await button(/^(General|通用设置)$/).click()
  const access = page.locator('select[aria-label="YourBuddy CLI"]')
  const grant = async value => {
    await access.selectOption(value)
    await until(async () => await access.isEnabled() && await access.inputValue() === value, 'CLI permission did not save')
  }
  assert.equal(await access.inputValue(), 'write')
  await capture(page.locator('.dpw-card').filter({ has: access }), 'cli-access.png')
  for (const id of ['library.set-script', 'wechat.article.prepare', 'wechat.article.verify']) {
    const expected = new URL('./tests/expected/' + id + '.json', import.meta.url)
    assert.deepEqual(command(['describe', id]), JSON.parse(await readFile(expected, 'utf8')))
  }
  // Only supply inline HTML. The original URL points at the local deny server.
  const prepare = ['wechat', 'article', 'prepare', '--url', proxy + '/article', '--stdin']
  const html = '<article><h1>书店夜读</h1><p>门口亮着一盏灯。</p><p>It is now here.</p>'
    + '<p><a href="/map">位置</a>和<a href="/map">路线</a></p></article>'
  command(prepare, '<article><p>Missing title</p></article>', 'WECHAT_CONTENT')
  const edition = command([...prepare, '--links', JSON.stringify({ [proxy + '/archive']: 'https://mp.weixin.qq.com/s/test' })],
    html.replace('</article>', '<p><a href="/archive">旧文</a></p></article>'))
  assert.equal(edition.title, '书店夜读')
  assert.equal(edition.phonePreview, 'unchecked')
  assert.equal(edition.externalLinks, 'endnotes')
  assert.equal(edition.stats.citations, 2)
  assert.equal(edition.stats.endnotes, 1)
  const body = await readFile(edition.body, 'utf8')
  assert.ok(body.includes('<br>' + proxy + '/map</p>'))
  assert.match(body, /门口亮着一盏灯。/)
  assert.match(await readFile(edition.preview, 'utf8'), /书店夜读/)
  await grant('off')
  command(['capabilities'], '', 'ACCESS_DENIED')
  await grant('read')
  const readable = ids()
  assert.ok(readable.includes('library.list'))
  command(['describe', 'library.create'], '', 'UNAVAILABLE')
  command(['library', 'create', '--title', 'Revoked'], '', 'UNAVAILABLE')
  assert.deepEqual(readable.filter(id => id.startsWith('wechat.')).sort(), [
    'wechat.article.get', 'wechat.article.verify', 'wechat.draft.get', 'wechat.draft.list',
    'wechat.draft.verify', 'wechat.published.search',
  ])
  command(prepare, html, 'UNAVAILABLE')
  assert.deepEqual(command(['wechat', 'article', 'get', '--id', edition.id]), edition)
  const verify = ['wechat', 'article', 'verify', '--id', edition.id, '--stdin']
  assert.equal(command(verify, body).ok, true)
  assert.equal(command(verify, body.replace('/map', '/lost')).endnotesEqual, false)
  assert.equal(command(verify, body.replace('now here', 'nowhere')).ok, false)
  assert.equal(command(verify, body.replace('一盏灯', '两盏灯')).ok, false)
  await grant('write')
  const restored = ids().filter(id => id.startsWith('wechat.') && !readable.includes(id))
  assert.deepEqual(restored.sort(), [
    'wechat.article.edit', 'wechat.article.prepare', 'wechat.assets.upload', 'wechat.draft.backup', 'wechat.draft.create', 'wechat.draft.update',
  ])
  console.log('Verified offline WeChat preparation, read-only comparison and restored draft permissions.')
  await page.keyboard.press('Escape')
  await access.waitFor({ state: 'hidden' })
  console.log('Verified setup, Skill, missing Host, and off/read/write permissions.')

  await button(/^(New session|新建会话)$/i).click()
  await page.locator('[data-composer-input][contenteditable="true"]:visible').first().waitFor()
  const composer = page.locator('[data-composer-input][contenteditable="true"]:visible').first()
  await composer.click()
  await page.keyboard.type('/y8', { delay: 80 })
  const entry = page.getByText(/使用 YourBuddy（y8）组合完成/)
  await entry.first().waitFor()
  assert.equal(await entry.count(), 1)
  await capture(page.locator('body'), 'skill.png')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Meta+a')
  await page.keyboard.press('Backspace')
  console.log('Verified Desktop skill discovery.')
  const title = '深夜书店的三位读者'
  const text = '晚上十一点，谁还会走进一家书店？'
  const correction = '书店要打烊了。门口却来了三位读者。'
  assert.equal(command(['library', 'list']).items.length, 0)
  const { id } = command(['library', 'create', '--title', title])
  const write = ['library', 'set-script', '--id', id, '--stdin']
  const read = () => command(['library', 'get', '--id', id]).script.trim()
  command(write, text)
  assert.equal(command(['library', 'list', '--query', '书店']).items[0].id, id)

  const openPanel = async name => {
    const entry = button(name)
    if (!(await entry.isVisible())) {
      await page.getByRole('navigation', { name: /Global panels|全局面板/ })
        .getByRole('button', { name: /^(More|更多)$/ }).first().click()
    }
    await entry.click()
  }
  await openPanel(/^(Library|片库)$/)
  const panel = page.locator('[data-plugin="dsh-oil-creator"][data-surface="library"]:visible')
  const toggle = panel.getByText(/^(WeChat edition|公众号版本)$/)
  await toggle.click()
  const version = panel.getByLabel(/^(Edition ID|版本 ID)$/)
  await version.fill(edition.id)
  await button(/^(Open edition|打开版本)$/).click()
  const source = panel.locator('details textarea')
  const preview = panel.locator('iframe[sandbox]')
  const formatted = await preview.getAttribute('srcdoc')
  assert.equal(formatted, body)
  assert.ok(formatted.includes('https://mp.weixin.qq.com/s/test'))
  await source.fill((await source.inputValue()).replace('一盏灯', '两盏灯'))
  await button(/^(Save new edition|保存新版本)$/).click()
  await until(async () => await version.inputValue() !== edition.id, 'Desktop did not create a new edition')
  const revised = command(['wechat', 'article', 'get', '--id', await version.inputValue()])
  assert.equal(revised.stats.endnotes, 1)
  assert.match(await readFile(revised.body, 'utf8'), /两盏灯/)
  assert.equal(await readFile(edition.body, 'utf8'), body)
  await capture(panel, 'wechat-edition.png')
  await toggle.click()
  await panel.locator('.contentRow').filter({ hasText: title }).first().click()
  const inspector = panel.locator('[data-surface="inspector"]')
  await inspector.getByRole('tab', { name: /^(Overview|概览)$/ }).click()
  const ready = inspector.getByRole('button', { name: /^(Ready to record|准备好录制了)$/ })
  await ready.click()
  await until(() => command(['library', 'get', '--id', id]).workflow === 'record', 'Stage was not shared')
  assert.equal(command(['library', 'set-stage', '--id', id, '--readyToRecord', 'false']).workflow, 'idle')
  await ready.waitFor()
  console.log('Verified shared edition revision, one endnote and record to idle round trip.')
  await inspector.getByRole('tab', { name: /^(Script|脚本)$/ }).click()
  const editor = inspector.locator('.scriptEditor')
  assert.equal((await editor.inputValue()).trim(), text)

  // Hold one autosave across CLI startup. Blur still commits through the real editor.
  await page.evaluate(() => {
    const original = window.setTimeout
    window.setTimeout = (fn, ms, ...args) => {
      if (ms !== 700) return original(fn, ms, ...args)
      window.setTimeout = original
      return original(fn, 30000, ...args)
    }
  })
  await editor.fill(correction)
  assert.equal(read(), text)
  command(write, '冲突写入', 'CONFLICT')
  await editor.blur()
  await until(() => read() === correction, 'Desktop edit did not reach the CLI')
  const final = '书店打烊前，三位读者推门而入。'
  command(write, final)
  await until(async () => (await editor.inputValue()).trim() === final, 'Open editor did not refresh')
  await capture(panel, 'library.png')
  console.log('Verified CLI ↔ Library round trip, unsaved edit conflict, and live editor refresh.')

  // Block one beforeinput until y8 commits, so the keypress precedes the next catalog poll.
  const newer = '店主放下钥匙，给三位读者留了一盏灯。'
  const barrier = proxy + '/y8-before-input'
  await page.route(barrier, async route => {
    command(write, newer)
    await route.fulfill({ status: 204, headers: { 'Access-Control-Allow-Origin': '*' } })
  }, { times: 1 })
  await editor.evaluate((field, url) => {
    field.focus()
    field.setSelectionRange(0, 0)
    field.addEventListener('beforeinput', () => {
      const request = new XMLHttpRequest()
      request.open('GET', url, false)
      request.send()
    }, { once: true })
  }, barrier)
  await page.keyboard.press('x')
  assert.equal(read(), newer)
  const stale = 'x' + final
  assert.equal((await editor.inputValue()).trim(), stale)
  await until(() => editor.evaluate(field => field.readOnly), 'Stale editor remained writable')
  await editor.blur()
  await editor.selectText()
  assert.equal((await editor.evaluate(field => field.value.slice(field.selectionStart, field.selectionEnd))).trim(), stale)
  await editor.press('y')
  await editor.blur()
  assert.equal(read(), newer)
  assert.equal((await editor.inputValue()).trim(), stale)
  await inspector.getByRole('button', { name: /^(Close|关闭)$/ }).click()
  await editor.waitFor({ state: 'hidden' })
  await panel.locator('.contentRow').filter({ hasText: title }).first().click()
  await inspector.getByRole('tab', { name: /^(Script|脚本)$/ }).click()
  assert.equal((await editor.inputValue()).trim(), newer)
  assert.ok(await editor.isEditable())
  const resumed = newer + '他们翻开了书。'
  await editor.fill(resumed)
  await editor.blur()
  await until(() => read() === resumed, 'Reopened draft did not save')
  console.log('Verified stale draft protection and editing after reopening the Library draft.')

  // Selecting Design materializes a top-level session without a model request.
  const sessions = () => Array.fromAsync(glob('sessions/*/session-*', { cwd: paths.profile }))
  const before = new Set(await sessions())
  await openPanel(/^(Artifacts|作品)$/)
  await page.locator('button[data-skill="claude-design"]:not([data-missing])').click()
  await page.locator('[data-composer-input][contenteditable="true"]:visible').first().waitFor()
  const session = await until(async () => (await sessions()).find(path => !before.has(path)), 'No new session')
  const { capabilities } = command(['library', 'readiness', '--session', basename(session)])
  assert.equal(capabilities.library, 'ready')
  for (const key of ['publishSkill', 'articleSkill', 'wechatPublisherSkill']) assert.equal(capabilities[key], 'ready')
  const actual = ids().sort()
  if (staged) assert.deepEqual(actual, await verifyProduct(staged))
  console.log('Verified Creator readiness and ' + actual.length + ' live actions.')
  if (media) {
    const { id } = command(['library', 'create', '--title', '影片校对'])
    const directory = join(root, 'Movies/视频项目', id)
    await cp(media, directory, { recursive: true })
    command(['library', 'refresh'])
    const inspect = command(['video', 'inspect', '--id', id])
    assert.equal(inspect.raw.file, 'sample.mp4')
    assert.equal(inspect.transcription, 'idle')
    const subtitle = () => command(['subtitle', 'preview', '--id', id])
    assert.match(subtitle().text, /书店校对稿/)
    for (const ratio of ['4x3', '3x4']) {
      const cover = command(['cover', 'preview', '--id', id + '::' + ratio])
      assert.ok(cover.found && cover.base64)
    }
    const frame = command(['video', 'frame', '--id', id, '--time', '0.5', '--source', 'raw'])
    assert.ok((await readFile(frame.output)).length)
    const compose = ['article', 'compose', '--id', id, '--stdin']
    const md = '# 书店\n\n' + subtitle().text + '\n\n![画面](images/' + basename(frame.output) + ')'
    const article = command(compose, md)
    command(compose, '# 已存在', 'CONFLICT')
    assert.equal(await readFile(article.path, 'utf8'), md)
    assert.match(subtitle().text, /书店校对稿/)
    assert.equal(command(['publish', 'inspect', '--id', id]).prepared, false)
    console.log('Verified corrected subtitles, both cover ratios, frame extraction, local Markdown and overwrite refusal.')
  }
} finally {
  try {
    await electron?.close()
  } finally {
    deny.close()
    await rm(root, { recursive: true, force: true })
  }
}
