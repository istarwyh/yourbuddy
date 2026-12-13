/** Exercise native docking and Better Sidebar on a disposable desktop workspace. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

async function expectFile(file, value) {
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    try {
      if ((await readFile(file, 'utf8')).trim() === value) return
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }
    await delay(100)
  }
  assert.fail('The workbench did not write ' + file)
}

/**
 * Check the live slot geometry, persisted edits and a terminal command.
 * @param {import('playwright').Page} page - The installed workbench with a new Session.
 * @param {string} home - Isolated HOME created by the installation test.
 */
export async function verifyPrimaryWorkbench(page, home) {
  const directory = join(home, 'Documents/deepseek-harness/default-workspace')
  const git = (...args) => execFileSync('/usr/bin/git', args, {
    cwd: directory, env: { PATH: '/usr/bin:/bin', HOME: home, GIT_CONFIG_NOSYSTEM: '1' },
  })
  const name = 'workbench-example.txt'
  const path = join(directory, name)
  git('init', '--quiet')
  await writeFile(path, 'Previous contents\n')
  git('add', name)
  git('-c', 'user.name=Test', '-c', 'user.email=workbench@example.invalid', 'commit', '--quiet', '-m', 'fixture')
  await writeFile(path, 'Local draft\n')

  const column = page.locator('[data-workbench-primary] [data-rightbar-col]')
  const dock = column.locator('[data-sidebar-right-panel][data-sidebar-right-open]:visible')
  const action = name => dock.getByRole('button', { name }).first()
  const toggle = dock.locator('[data-sidebar-right-toggle]').first()
  const mode = dock.locator('[data-sidebar-right-mode]').first()
  const addTab = () => action(/^(New tab|新标签页)$/).click()
  const frame = page.locator('[data-workbench-primary]')
  const ready = async () => frame.evaluate(async element => {
    await Promise.allSettled(element.getAnimations().map(animation => animation.finished))
  })
  const compose = page.locator('[data-composer-input][contenteditable="true"]:visible').first()
  await toggle.waitFor()
  await ready()
  const panel = await column.boundingBox()
  const conversation = await compose.boundingBox()
  assert.ok(panel && conversation && panel.x > 0 && panel.width > conversation.width)
  assert.ok(panel.x + panel.width <= conversation.x)
  const edge = await frame.locator('[data-side="rightbar"]').boundingBox()
  assert.ok(edge && Math.abs(edge.x + edge.width / 2 - panel.x - panel.width) < 2)
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2)
  await page.mouse.down()
  await page.mouse.move(edge.x - 45, edge.y + edge.height / 2, { steps: 5 })
  await page.mouse.up()
  await page.waitForFunction(width => document.querySelector('[data-rightbar-col]').clientWidth < width - 20, panel.width)
  const resized = await column.evaluate(element => element.clientWidth)
  await action(/^Side Chat |^侧边对话/).click()
  await dock.locator('[data-better-sidechat-fork-notice]').waitFor({ timeout: 10000 })
  await action(/^Files Browse|^文件 浏览/).click()
  await dock.getByText(name, { exact: true }).first().dblclick()
  const editor = dock.locator('.cm-content:visible').first()
  await editor.click()
  await editor.press('Meta+a')
  const edit = 'Edited in YourBuddy'
  await page.keyboard.insertText(edit)
  await editor.press('Meta+s')
  await expectFile(path, edit)
  await toggle.click()
  await frame.locator('[data-sidebar-right-expand]:visible').waitFor()
  await ready()
  assert.equal(await column.evaluate(element => element.clientWidth), 0)
  assert.ok((await compose.boundingBox()).width > conversation.width + 100)
  await frame.locator('[data-sidebar-right-expand]:visible').click()
  await toggle.waitFor()
  await ready()
  assert.equal(await column.evaluate(element => element.clientWidth), resized)
  assert.equal((await editor.innerText()).trim(), edit)
  await mode.click()
  await page.locator('[data-sidebar-right-panel="fullscreen"][data-sidebar-right-open]').waitFor()
  assert.ok((await dock.boundingBox()).width >= await page.evaluate(() => innerWidth))
  await mode.click()
  await page.locator('[data-sidebar-right-panel="push"][data-sidebar-right-open]').waitFor()
  await addTab()
  await action(/^Git /).click()
  await dock.locator('div[data-sidebar-right-tab]:visible').getByText(name, { exact: true }).last().click()
  await dock.getByText('Previous contents', { exact: false }).first().waitFor({ timeout: 10000 })
  await addTab()
  await action(/^(New terminal Run|新建终端)/).click()
  await dock.locator('.xterm-helper-textarea:visible').first().focus()
  await page.keyboard.type('printf running > workbench-terminal.txt')
  await page.keyboard.press('Enter')
  await expectFile(join(directory, 'workbench-terminal.txt'), 'running')
  await page.keyboard.type('exit')
  await page.keyboard.press('Enter')
  console.log('PASS: central workbench, right conversation, resize, collapse, restore, fullscreen, file save, Git diff and terminal')
}
