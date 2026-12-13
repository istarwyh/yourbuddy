/** Keyless checks for the installed workbench in an isolated Desktop profile. */
import assert from 'node:assert/strict'
import { mkdir, readFile, readdir, realpath } from 'node:fs/promises'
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

/**
 * Create an episode, then verify the local script saved by the Library inspector.
 * @param {import('playwright').Page} page - Desktop workbench.
 * @param {string} home - Temporary HOME supplied to the smoke instance.
 */
export async function verifyCreator(page, home) {
  const folder = join(home, 'Movies', '视频项目')
  await mkdir(folder, { recursive: true })
  await openPanel(page, /^(Library|片库)$/)
  const library = page.locator('[data-plugin="dsh-oil-creator"][data-surface="library"]')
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
  await inspector.getByText(/^(Script|脚本)$/).click()
  await inspector.locator('.scriptEditor').fill(script)
  const episode = (await readdir(folder)).find(entry => entry.endsWith(`_${title}`))
  assert.ok(episode)
  const path = join(folder, episode, 'script.md')
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    try {
      if ((await readFile(path, 'utf8')).trim() === script) return
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await delay(100)
  }
  assert.fail('The Library did not save the new script')
}

/**
 * Start a design through the shipped Artifacts tile. Leave the draft unsent.
 * @param {import('playwright').Page} page - Desktop workbench.
 */
export async function verifyDesign(page) {
  await openPanel(page, /^(Artifacts|作品)$/)
  await page.locator('button[data-skill="claude-design"]:not([data-missing])').click()
  await page.locator('[data-composer-input][contenteditable="true"]')
    .filter({ hasText: /Design this for me|帮我设计/ }).first().waitFor()
}
