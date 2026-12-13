/** Exercise a packaged macOS menu-bar icon in a fresh profile without relaunching an untracked application. */
import assert from 'node:assert/strict'
import { mkdtemp, readFile, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const [bundle, playwrightModule] = process.argv.slice(2)
if (!bundle || !playwrightModule) {
  throw new Error('Usage: node tray-smoke.mjs <YourBuddy Desktop.app> <Playwright module directory>')
}
const { _electron } = createRequire(import.meta.url)(resolve(playwrightModule))
const home = await mkdtemp(join(tmpdir(), 'yourbuddy-tray-'))
const data = join(home, 'Library', 'Application Support', 'YourBuddy Desktop')
const profile = join(data, 'electron-user-data')
const preferences = join(profile, 'workbench.json')
const denied = createServer(socket => socket.destroy())
await new Promise((resolve, reject) => denied.once('error', reject).listen(0, '127.0.0.1', resolve))
const proxy = 'http://127.0.0.1:' + denied.address().port
const launch = () => _electron.launch({
  executablePath: resolve(bundle, 'Contents/MacOS/YourBuddy Desktop'),
  cwd: home, chromiumSandbox: true, timeout: 60000,
  args: ['--lang=en-US', '--proxy-server=' + proxy],
  env: {
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8',
    HOME: home, CFFIXED_USER_HOME: home, YOURBUDDY_DATA_DIR: data,
    DSH_DESKTOP_DIAGNOSTIC_FILE: join(home, 'diagnostic.log'),
    NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: proxy, HTTP_PROXY: proxy, NO_PROXY: '127.0.0.1,localhost,::1',
  },
})

async function waitFor(read, description, timeout = 5000) {
  const until = Date.now() + timeout
  do {
    const value = await read()
    if (value) return value
    await delay(100)
  } while (Date.now() < until)
  assert.fail(description)
}

async function openWorkbench(electron) {
  const active = await electron.evaluate(({ app }) => app.getPath('userData'))
  assert.equal(await realpath(active), await realpath(profile))
  return waitFor(async () => {
    for (const page of electron.windows()) {
      const button = name => page.getByRole('button', { name }).first()
      if (await button(/Add API Key|添加 API Key/).isVisible()) {
        await button(/Add API Key|添加 API Key/).click()
        await button(/Set up later|稍后配置/).click()
      } else if (await button(/YourBuddy Help|YourBuddy 帮助/).isVisible()) return page
    }
  }, 'The workbench did not open', 60000)
}

async function verifyTray(electron, reopening) {
  const page = await openWorkbench(electron)
  const window = await electron.browserWindow(page)
  // Observe the real menu on a locale refresh. Supply deterministic native sheet decisions and
  // intercept process-level commands so restart remains inside the Playwright-owned instance.
  await electron.evaluate(({ app, dialog, Tray }) => {
    const state = globalThis.traySmoke = {
      quit: 0, relaunch: 0, prompts: [], answers: [],
      item: id => state.menu?.getMenuItemById('yourbuddy-' + id),
      originals: { quit: app.quit, relaunch: app.relaunch, dialog: dialog.showMessageBox, menu: Tray.prototype.setContextMenu },
    }
    Tray.prototype.setContextMenu = function (menu) {
      state.originals.menu.call(this, menu)
      if (menu?.getMenuItemById('yourbuddy-show')) {
        state.tray = this
        state.menu = menu
      }
    }
    dialog.showMessageBox = async (_owner, options) => {
      state.prompts.push(options?.buttons)
      return state.answers.shift() ?? { response: 2, checkboxChecked: false }
    }
    app.quit = () => { state.quit++ }
    app.relaunch = () => { state.relaunch++ }
  })
  const status = () => electron.evaluate(({ app, Tray }) => {
    const state = globalThis.traySmoke
    return {
      active: state.tray instanceof Tray && !state.tray.isDestroyed(),
      show: state.item('show')?.label,
      product: state.item('version')?.label,
      version: app.getVersion(),
      mode: ['ask', 'hide', 'quit'].find(mode => state.item('close-' + mode)?.checked),
      quit: state.quit, relaunch: state.relaunch, prompts: state.prompts,
    }
  })
  const assertApplicationMenu = async labels => {
    const identity = await electron.evaluate(({ app, Menu }) => {
      const application = Menu.getApplicationMenu().items[0]
      const label = role => application.submenu.items.find(item => item.role === role)?.label
      return {
        name: app.getName(), menu: application.label,
        labels: [label('about'), label('hide'), label('quit')],
      }
    })
    assert.deepEqual(identity, { name: 'YourBuddy Desktop', menu: 'YourBuddy Desktop', labels })
  }
  const click = id => electron.evaluate((_, id) => { globalThis.traySmoke.item(id).click() }, id)
  const close = async (response, checkboxChecked = false) => {
    if (response !== undefined) {
      await electron.evaluate((_, answer) => { globalThis.traySmoke.answers.push(answer) }, { response, checkboxChecked })
    }
    await window.evaluate(win => { win.close() })
  }
  const visible = () => window.evaluate(win => win.isVisible())
  const saved = async mode => {
    await waitFor(async () => {
      if ((await status()).mode !== mode) return false
      try { return JSON.parse(await readFile(preferences, 'utf8')).closeAction === mode }
      catch (error) { if (error.code !== 'ENOENT') throw error }
    }, 'Expected persisted close mode ' + mode)
  }
  try {
    await page.evaluate(() => { window.__DSH_LOCALE__.onChange('en'); window.__DSH_LOCALE__.onChange('zh') })
    await waitFor(async () => (await status()).show === '显示窗口', 'Chinese menu was not installed on a native Tray')
    await assertApplicationMenu(['关于 YourBuddy Desktop', '隐藏 YourBuddy Desktop', '退出 YourBuddy Desktop'])
    await page.evaluate(() => { window.__DSH_LOCALE__.onChange('en') })
    await waitFor(async () => (await status()).show === 'Show window', 'English menu did not replace the Chinese menu')
    await assertApplicationMenu(['About YourBuddy Desktop', 'Hide YourBuddy Desktop', 'Quit YourBuddy Desktop'])
    const initial = await status()
    assert.equal(initial.active, true)
    assert.equal(initial.product, 'YourBuddy Desktop ' + initial.version)
    assert.equal(initial.mode, reopening ? 'hide' : 'ask')
    if (!reopening) {
      await close(2, true)
      await waitFor(async () => (await status()).prompts.length === 1, 'No close sheet')
      assert.deepEqual((await status()).prompts[0], ['Hide window', 'Quit YourBuddy', 'Cancel'])
      assert.equal(await visible(), true)
      assert.equal((await status()).mode, 'ask')
      await close(0, true)
      await saved('hide')
    } else await close()
    await waitFor(async () => !await visible(), 'Closing did not hide the window')
    await click('show')
    await waitFor(visible, 'Tray did not show the original window')
    assert.equal((await status()).prompts.length, reopening ? 0 : 2)
    if (!reopening) return
    await click('close-quit')
    await saved('quit')
    await close()
    await waitFor(async () => (await status()).quit === 1, 'Close did not request quit')
    await click('close-ask')
    await saved('ask')
    await close(1)
    await waitFor(async () => (await status()).quit === 2, 'Close sheet did not request quit')
    await click('close-hide')
    await saved('hide')
    await click('quit')
    assert.equal((await status()).quit, 3)
    await click('restart')
    await waitFor(async () => (await status()).relaunch === 1, 'Restart did not request a relaunch')
    assert.equal((await status()).quit, 4)
  } finally {
    await electron.evaluate(({ app, dialog, Tray }) => {
      const { originals } = globalThis.traySmoke
      app.quit = originals.quit
      app.relaunch = originals.relaunch
      dialog.showMessageBox = originals.dialog
      Tray.prototype.setContextMenu = originals.menu
    })
  }
}

console.log('YourBuddy tray evidence', home)
try {
  for (const reopening of [false, true]) {
    const electron = await launch()
    try { await verifyTray(electron, reopening) } finally { await electron.close() }
  }
  console.log('PASS native macOS tray, locale and version, close choices, hide and restore, cold restart, quit and relaunch requests')
} finally {
  denied.close()
}
