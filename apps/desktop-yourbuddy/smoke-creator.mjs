/** Keyless checks for the installed workbench in an isolated Desktop profile. */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

async function openPanel(page, name) {
  const entry = page.getByRole('button', { name }).first()
  if (!await entry.isVisible()) {
    await page.getByRole('navigation', { name: /Global panels|全局面板/ })
      .getByRole('button', { name: /^(More|更多)$/ }).first().click()
  }
  await entry.click()
}

async function waitForValue(read, description) {
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    const result = await read()
    if (result) return result
    await delay(100)
  }
  assert.fail(description)
}

async function writePreview(folder) {
  const project = join(folder, '2026-12-12_Offline preview')
  const article = join(project, '公众号文章')
  const assets = new URL('../desktop-tauri/product/media-desk/assets/', import.meta.url)
  await mkdir(article, { recursive: true })
  await copyFile(new URL('v-aurora.mp4', assets), join(project, 'clip.mp4'))
  await writeFile(join(project, 'clip.srt'), '1\n00:00:00,000 --> 00:00:01,500\nOffline caption\n\n')
  await copyFile(new URL('aurora.jpg', assets), join(article, 'sky.jpg'))
  await writeFile(join(article, 'post.md'), '# Story of a city\n\n![Sky](sky.jpg)\n\nLocal article\n')
}

/**
 * Create an episode, then verify the local script saved by the Library inspector.
 * @param {import('playwright').Page} page - Desktop workbench.
 * @param {string} home - Temporary HOME supplied to the smoke instance.
 */
export async function verifyCreator(page, home) {
  const folder = join(home, 'Movies', '视频项目')
  await writePreview(folder)
  await page.getByRole('button', { name: /^(New session|新建会话)$/i }).first().click()
  const composer = page.locator('[data-composer-input][contenteditable="true"]:visible').first()
  await composer.waitFor()
  // Starting from a global panel must restore the active session and open a docked tab.
  await openPanel(page, /^(Artifacts|作品)$/)
  const launch = () => openPanel(page, /^(Library|片库)$/)
  await launch()
  const panel = page.locator('[data-sidebar-right-panel][data-sidebar-right-open]')
  const library = panel.locator('[data-plugin="dsh-oil-creator"][data-surface="library"]:visible')
  await library.getByRole('button', { name: /^(New content|新建内容)$/ }).waitFor()
  const settings = library.locator('[data-surface="settings-card"]')
  const header = settings.getByRole('button', { name: /Content workbench|内容工作台/ })
  if (await header.getAttribute('aria-expanded') === 'false') await header.click()
  await settings.locator('.capabilityItem').first().waitFor()
  const configured = await settings.locator('.path:not(.empty)').innerText()
  assert.equal(await realpath(configured), await realpath(folder))
  assert.equal(await settings.getByRole('checkbox').count(), 4)
  assert.equal(await settings.locator('input[type="password"]').count(), 2)

  const title = 'Offline test episode'
  const script = 'A local script in the YourBuddy library.'
  await library.getByRole('button', { name: /^(New content|新建内容)$/ }).click()
  const name = page.locator('#oil-create-name')
  await name.fill(title)
  await name.press('Enter')
  const inspector = library.locator('[data-surface="inspector"]')
  const tab = name => inspector.getByRole('tab', { name })
  await tab(/^(Script|脚本)$/).click()
  const editor = inspector.locator('.scriptEditor')
  await editor.fill(script)
  // Switch before the idle timer expires. The outgoing script must still be saved.
  await library.locator('.contentRow').filter({ hasText: 'Offline preview' }).click()
  const episode = (await readdir(folder)).find(entry => entry.endsWith(`_${title}`))
  assert.ok(episode)
  const path = join(folder, episode, 'script.md')
  await waitForValue(async () => {
    try {
      return (await readFile(path, 'utf8')).trim() === script
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
  }, 'The Library lost the edit when switching episodes')

  await tab(/^(Video|视频)$/).click()
  await waitForValue(() => inspector.locator('video').evaluate(video => video.videoWidth && video.duration > 0),
    'The video preview could not decode the local file')
  await tab(/^(Subtitles|字幕)$/).click()
  await inspector.getByText('Offline caption').waitFor()
  await tab(/^(Article|文章)$/).click()
  await inspector.getByText('Local article').waitFor()
  await inspector.locator('.article img').first().evaluate(image => image.decode())
  await library.locator('.contentRow').filter({ hasText: title }).click()
  await tab(/^(Script|脚本)$/).click()
  await waitForValue(async () => (await editor.inputValue()).trim() === script, 'The script did not reopen')
  await launch()
  await panel.waitFor({ state: 'hidden' })
  await composer.waitFor()
  await launch()
  await editor.waitFor()
  assert.equal((await editor.inputValue()).trim(), script)
  if (await panel.getAttribute('data-sidebar-right-panel') === 'push') {
    await waitForValue(async () => {
      const [bounds, input] = await Promise.all([library.boundingBox(), composer.boundingBox()])
      return bounds && input && input.x >= bounds.x + bounds.width
    }, 'The Library covered the chat composer after reopening')
  }
}

async function sessionIds(dshHome) {
  const path = join(dshHome, 'sessions')
  const items = await Promise.all((await readdir(path, { withFileTypes: true }))
    .filter(entry => entry.isDirectory()).map(entry => readdir(join(path, entry.name))))
  return items.flat().filter(name => name.startsWith('session-'))
}

// Seed the same on-disk artifact record the managed tool writes, without sending a model request.
async function createBoard(home, dshHome, sessionId) {
  const root = join(home, 'Documents', 'deepseek-harness', 'default-workspace', 'Smoke design')
  const project = join(root, 'project')
  const canvas = join(project, 'canvas.json')
  await mkdir(project, { recursive: true })
  await writeFile(canvas, JSON.stringify({
    v: 3, title: 'Offline design', pages: [], notes: {}, designSystems: [], order: ['Main.dc.html'],
    boards: { 'Main.dc.html': { x: 0, y: 0, w: 400, h: 300 } },
  }))
  await writeFile(join(project, 'Main.dc.html'), '<h1>Local artwork</h1>')
  const records = join(dshHome, 'baoyu-design', 'artifacts')
  const hash = createHash('sha256').update(root).digest('hex').slice(0, 24)
  await mkdir(records, { recursive: true })
  await writeFile(join(records, hash + '.json'), JSON.stringify({
    v: 1, root, sessionId, title: 'Offline design', skill: 'claude-design', plugin: 'dsh-claude-design',
    openedAt: new Date().toISOString(),
  }))
  return canvas
}

/**
 * Start an unsent design draft and edit its fixture canvas in the installed desktop browser.
 * @param {import('playwright').Page} page - Desktop workbench.
 * @param {string} home - Temporary HOME supplied to the smoke instance.
 * @param {string} data - Isolated desktop data directory.
 */
export async function verifyDesign(page, home, data) {
  const dshHome = join(data, 'dsh-home')
  const before = new Set(await sessionIds(dshHome))
  await openPanel(page, /^(Artifacts|作品)$/)
  await page.locator('button[data-skill="claude-design"]:not([data-missing])').click()
  await page.locator('[data-composer-input][contenteditable="true"]')
    .filter({ hasText: /Design this for me|帮我设计/ }).first().waitFor()
  const session = await waitForValue(async () => (await sessionIds(dshHome)).find(id => !before.has(id)),
    'Design did not create a new session')
  const canvas = await createBoard(home, dshHome, session)
  const contents = async () => JSON.parse(await readFile(canvas, 'utf8'))

  await openPanel(page, /^(Artifacts|作品)$/)
  const item = page.locator('.bda-item').filter({ hasText: 'Offline design' })
  await item.hover()
  await item.getByRole('button', { name: /More actions|更多操作/ }).click()
  await page.getByText(/^(Rename|重命名)$/).click()
  const field = page.getByRole('dialog').getByRole('textbox')
  await field.fill('Edited design')
  await field.press('Enter')
  await waitForValue(async () => (await contents()).title === 'Edited design', 'The artifact title was not saved')

  const opening = page.waitForResponse(response => new URL(response.url()).pathname === '/api/baoyu-design.artifacts.open')
  await page.locator('.bda-card').filter({ hasText: 'Edited design' }).click()
  const { url, sessionId } = await (await opening).json()
  assert.equal(sessionId, session)
  // A browser tab can be replaced as the desktop transitions between sessions.
  const editor = await waitForValue(async () => {
    for (const tab of page.context().pages()) {
      if (!tab.url().startsWith(url)) continue
      try {
        if (await tab.frameLocator('iframe[title="Main.dc.html"]').getByText('Local artwork').isVisible()) return tab
      } catch (error) {
        if (!tab.isClosed()) throw error
      }
    }
  }, 'The desktop browser did not render the local design')
  await editor.locator('[data-mega-title-text]').filter({ hasText: /^Main$/ }).dblclick()
  const name = editor.locator('[data-mega-chrome="rename"]')
  await name.fill('Updated artboard')
  await name.press('Enter')
  await waitForValue(async () => (await contents()).boards['Main.dc.html'].title === 'Updated artboard',
    'Editing the artboard did not persist the new name')
}
