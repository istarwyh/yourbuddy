/** Exercise personal settings and the Better Sidebar file service in an isolated installation. */
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const name = 'Personal workspace'
const headline = 'Start my next project'

/**
 * Save a name and headline and verify that the next launch renders both.
 * @param {import('playwright').Page} page - Ready Desktop renderer.
 * @param {string} home - Temporary installation home used by the packaged-app test.
 * @param {boolean} reopening - Check the previously saved customization.
 * @param {string[]} activeRows - Required runtime entries for a fresh installation of this version.
 */
export async function verifyWorkbench(page, home, reopening = false, activeRows = []) {
  const button = label => page.getByRole('button', { name: label }).first()
  await button(/^(New session|新建会话)$/i).click()
  if (!reopening) {
    const filename = 'yourbuddy-workspace.md'
    await writeFile(join(home, filename), '# Local workbench\n')
    const result = await page.evaluate(async ({ home, filename }) => {
      const response = await fetch('/sidebar/api/fs.tree', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionId: 'workbench-smoke', cwd: home, path: home, exclude: [] }),
      })
      const listing = await response.json()
      const desktop = window.yourBuddyDesktop
      const preview = await desktop.previewEnvironment({ mode: 'desktopOnly', shellPath: null })
      return {
        found: listing.ok && listing.value.entries.some(entry => entry.name === filename),
        version: desktop.productVersion,
        updates: window.dshDesktop.updates !== undefined,
        mode: preview.status.state,
        tools: preview.tools.map(tool => tool.name),
      }
    }, { home, filename })
    assert.equal(result.found, true)
    assert.equal(result.mode, 'desktopOnly')
    assert.deepEqual(result.tools, ['git', 'python3', 'ffmpeg', 'ffprobe'])
    assert.ok(result.version)

    await button(/^(Account menu|账号菜单)$/).click()
    await page.getByText(/^(Settings|设置)$/).first().click()
    await button(/^(General|通用设置)$/).click()
    const brand = page.locator('[aria-labelledby="dpw-title"]')
    await brand.waitFor()
    await page.getByText('YourBuddy Desktop ' + result.version + ' · DSH ', { exact: false }).first().waitFor()
    if (!result.updates) assert.equal(await page.getByText(/^(Update channel|更新通道)$/).count(), 0)
    await page.locator('.dpw-permission-row').nth(4).waitFor()
    await page.locator('[aria-labelledby="dpw-network-proxy-title"] select:enabled').waitFor()
    await button(/^(Manage dsh command|管理 dsh 命令)$/).waitFor()
    const components = page.locator('[data-yourbuddy-components]')
    await components.locator('summary').click()
    for (const row of activeRows) await components.getByText(`${row} · active`, { exact: true }).waitFor()
    await components.getByText('harbor-evolution · active', { exact: true }).waitFor()
    await components.getByText('harbor-dsh · ok', { exact: true }).waitFor()
    await components.getByText('evolve-agent-with-harbor · registered', { exact: true }).waitFor()
    await components.locator('summary').click()
    await brand.getByRole('textbox').nth(0).fill(name)
    await brand.getByRole('textbox').nth(1).fill(headline)
    await brand.locator('.dpw-button-primary').click()
    await brand.locator('.dpw-success').waitFor()
    await page.keyboard.press('Escape')
    await brand.waitFor({ state: 'hidden' })
  }
  await page.getByText(name, { exact: true }).first().waitFor()
  await page.locator('.yourbuddy-heading').getByText(headline, { exact: true }).waitFor()
  assert.equal(await page.getByText(/^(Into the Unknown|探索未至之境)$/).first().isVisible(), false)
}
