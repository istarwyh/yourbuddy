/** Install a local DMG into an isolated directory and exercise the packaged workbench. */

import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { appendFile, mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { officialBundles } from './product/official-bundles.mjs'
import { verifyPrimaryWorkbench } from './product/primary-workbench-smoke.mjs'
import { verifyWorkbench } from './product/workbench-smoke.mjs'
import { verifyExtensions } from './product/extensions-smoke.mjs'
import { verifyCreator, verifyDesign } from './smoke-creator.mjs'
import { verifyMediaDesk } from './product/media-desk-smoke.mjs'
import { skipSignInOnboarding, startSignInFixture } from './product/sign-in-smoke.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'media-desk': { type: 'boolean', default: false },
    'sign-in': { type: 'boolean', default: false },
    'after-update': { type: 'string' },
  },
})
const [dmg, playwrightModule] = positionals
if (positionals.length !== 2) {
  throw new Error('Usage: node smoke-install.mjs <YourBuddy DMG> <Playwright module directory> [--media-desk] [--sign-in] [--after-update <previous version>]')
}

const { _electron } = createRequire(import.meta.url)(resolve(playwrightModule))
const root = await mkdtemp(join(tmpdir(), 'yourbuddy-install-'))
const mount = join(root, 'volume')
const support = join(root, 'Library', 'Application Support')
const data = join(support, 'YourBuddy Desktop')
const shared = join(support, 'YourBuddy')
const appName = 'YourBuddy Desktop'
const app = join(root, `${appName}.app`)
const bundle = 'dsh-yourbuddy-workbench'
const codex = '@deepseek-ai/dsh-subagent-codex'

console.log(`YourBuddy installation evidence: ${root}`)
await mkdir(mount)
execFileSync('/usr/bin/hdiutil', ['attach', resolve(dmg), '-readonly', '-nobrowse', '-mountpoint', mount])
try {
  execFileSync('/usr/bin/ditto', [join(mount, `${appName}.app`), app])
} finally {
  execFileSync('/usr/bin/hdiutil', ['detach', mount])
}
execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
const plist = join(app, 'Contents', 'Info.plist')
const plistValue = key => execFileSync('/usr/bin/plutil', ['-extract', key, 'raw', plist], { encoding: 'utf8' }).trim()
assert.equal(plistValue('CFBundleIdentifier'), 'io.github.istarwyh.yourbuddy.desktop')
const executable = join(app, 'Contents', 'MacOS', plistValue('CFBundleExecutable'))
const upgradeFrom = values['after-update']
const bootRecord = join(data, 'electron-user-data', 'desktop', 'yourbuddy-prepared-update.json')
if (upgradeFrom !== undefined) {
  const target = plistValue('CFBundleShortVersionString')
  assert.notEqual(upgradeFrom, target)
  await mkdir(dirname(bootRecord), { recursive: true })
  await writeFile(bootRecord, JSON.stringify({ installed: upgradeFrom, target, channel: 'stable', attempted: true }))
}
const denied = createServer(socket => socket.destroy())
await new Promise((resolve, reject) => denied.once('error', reject).listen(0, '127.0.0.1', resolve))
const proxy = `http://127.0.0.1:${denied.address().port}`
const env = {
  PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
  LANG: 'en_US.UTF-8',
  HOME: root,
  CFFIXED_USER_HOME: root,
  DSH_DESKTOP_DIAGNOSTIC_FILE: join(root, 'startup-error.log'),
  NODE_USE_ENV_PROXY: '1',
  HTTPS_PROXY: proxy,
  HTTP_PROXY: proxy,
  NO_PROXY: '127.0.0.1,localhost,::1',
}
const button = (page, name) => page.getByRole('button', { name, exact: true }).first()
async function workbench(electron, needsSetup = false) {
  const deadline = Date.now() + 60000
  while (Date.now() < deadline) {
    for (const page of electron.windows()) {
      await page.getByRole('button').first().waitFor({ state: 'visible', timeout: 2000 }).catch(() => undefined)
      if (page.isClosed()) continue
      if (await button(page, /Add API Key|添加 API Key/).isVisible()) {
        await button(page, /Add API Key|添加 API Key/).click()
        await button(page, /Set up later|稍后配置/).click()
        needsSetup = false
        continue
      }
      if (!needsSetup && await button(page, /YourBuddy Help|YourBuddy 帮助/).isVisible()) return page
    }
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  for (const page of electron.windows()) {
    console.error(page.url(), (await page.locator('body').innerText({ timeout: 1000 }).catch(() => '')).slice(0, 1200))
  }
  throw new Error('YourBuddy workbench did not open')
}

const launch = () => _electron.launch({
  executablePath: executable,
  chromiumSandbox: true,
  cwd: root,
  env,
  args: ['--lang=en-US', `--proxy-server=${proxy}`],
  timeout: 60000,
})
let electron
let signIn
try {
  if (values['sign-in']) signIn = await startSignInFixture(shared)
  if (upgradeFrom === '0.5.3') {
    // Exercise the previous local adapter settings through Cordis without installing its script.
    const profileDir = join(shared, 'dsh-home/profiles/desktop')
    await mkdir(profileDir, { recursive: true })
    const oldScript = join(await realpath(shared), 'dsh-home/ego-lite/ego-cli.mjs')
    await appendFile(join(profileDir, 'cordis.patch.yml'), [
      '- id: ego-browser',
      '  name: dsh-ego-browser',
      '  config:',
      '    egoBin: ' + JSON.stringify(oldScript),
      '    residentExecutor: false',
      '    disableFrameRelay: true',
      '    idleTimeoutMin: 0',
      '    isolateSpaces: false',
      '',
    ].join('\n'))
  }
  electron = await launch()
  const { activeData, dshHome } = await electron.evaluate(({ app }) => ({
    activeData: app.getPath('userData'), dshHome: process.env.DSH_HOME,
  }))
  assert.equal(dshHome, join(dirname(dirname(activeData)), 'YourBuddy', 'dsh-home'))
  assert.equal(await realpath(activeData), await realpath(join(data, 'electron-user-data')))
  await signIn?.authorize(electron)
  // On the first launch the sidebar can render before the API key onboarding dialog.
  const page = await workbench(electron, signIn === undefined)
  if (signIn !== undefined) {
    await skipSignInOnboarding(page)
    console.log('PASS: loopback account authorization returns to YourBuddy Desktop')
  }
  if (upgradeFrom !== undefined) {
    const deadline = Date.now() + 15_000
    let confirmed = false
    while (!confirmed && Date.now() < deadline) {
      const record = JSON.parse(await readFile(bootRecord, 'utf8'))
      confirmed = record.installed === upgradeFrom && record.workspaceMounted === true
      if (!confirmed) await new Promise(resolve => setTimeout(resolve, 100))
    }
    assert.ok(confirmed, 'The packaged workspace did not acknowledge its first mount after update')
    console.log('PASS: simulated replacement reaches the packaged workspace boot acknowledgement')
  }
  const profile = join(shared, 'dsh-home', 'profiles', 'desktop', 'package.json')
  const profileManifest = JSON.parse(await readFile(profile, 'utf8'))
  for (const name of [bundle, codex, ...officialBundles]) {
    assert.equal(profileManifest.dsh.profile.bundles.filter(entry => entry === name).length, 1, name)
  }
  const helpButton = button(page, /YourBuddy Help|YourBuddy 帮助/)
  assert.ok(await helpButton.evaluate(element => {
    const bounds = element.getBoundingClientRect()
    const target = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
    return element.contains(target)
  }), 'Help must be visible beside the workbench before any scrolling')
  await helpButton.click()
  const help = page.getByRole('dialog', { name: /YourBuddy Help|YourBuddy 帮助/ })
  await help.waitFor()
  await button(help, /Close|关闭/).click()
  await verifyWorkbench(page, root, false, [
    'ui-sidechat', 'timeline-experimental', 'ui-voice-input', 'api-speech-to-text',
    'read-aloud', 'ui-read-aloud', 'optional-tool-session-query', 'cua-macos', 'ui-cua',
  ])
  console.log('PASS: all six official defaults and the native macOS Computer Use provider are active')

  await button(page, /^(New session|新建会话)$/i).click()
  await button(page, /^(Coding|编码)$/).click()
  await page.getByText(/^(Content creation|内容创作)$/, { exact: true }).last().click()
  await button(page, /^(Content creation|内容创作)$/).waitFor()
  await button(page, /^(Content creation|内容创作)$/).click()
  await page.getByText(/^(Coding|编码)$/, { exact: true }).last().click()
  await button(page, /^(Coding|编码)$/).waitFor()

  await button(page, /Pomodoro|番茄钟/).click()
  await button(page, /^(Start|开始)$/).click()
  await button(page, /^(Pause|暂停)$/).click()
  await page.screenshot({ path: join(root, 'workbench.png') })
  if (values['media-desk']) {
    await button(page, /Close the Pomodoro panel|关闭番茄钟面板/).click()
    await verifyMediaDesk(page)
    await page.screenshot({ path: join(root, 'media-desk.png') })
  }

  if (!values['media-desk']) await button(page, /Close the Pomodoro panel|关闭番茄钟面板/).click()
  await verifyExtensions(page, root, app)
  await verifyPrimaryWorkbench(page, root)
  await verifyCreator(page, root)
  await verifyDesign(page, root, shared)
  console.log('PASS: desktop settings, Codex, context tools, sidebar, browser, marketplace, Harbor, Library and Design')
  await electron.close()
  electron = await launch()
  const reopened = await workbench(electron)
  await verifyWorkbench(reopened, root, true)
  if (signIn !== undefined) {
    await button(reopened, /Account menu|账号菜单/).click()
    await reopened.getByRole('menuitem', { name: /Sign out|退出登录/ }).first().waitFor()
    await reopened.keyboard.press('Escape')
    assert.equal(await reopened.locator('[data-desktop-onboarding]').count(), 0)
  }
  if (values['media-desk']) {
    await verifyMediaDesk(reopened, true)
    console.log('PASS: bundled Media Desk, local image upload and scheduled draft after cold restart')
  }
  assert.equal(JSON.parse(await readFile(profile, 'utf8')).dsh.profile.bundles.filter(name => name === bundle).length, 1)
  await electron.close()
  electron = undefined
  const resources = join(app, 'Contents', 'Resources')
  execFileSync(join(resources, 'runtime/cli/bin/dsh'), ['--profile', 'headless', '--dump-config'], {
    env, cwd: root, timeout: 30000, stdio: 'ignore',
  })
  await readFile(join(shared, 'dsh-home', 'profiles', 'headless', 'package.json'))
  await assert.rejects(realpath(join(data, 'dsh-home')), { code: 'ENOENT' })
  console.log('PASS: desktop and terminal share the Tauri data directory and retain separate Electron settings')
  for (const [file, flag] of [
    ['runtime/cli/bin/dsh', '--version'],
    ['runtime/cli/host/pnpm', '--version'],
    ['yourbuddy-harbor/venv/bin/harbor', '--version'],
    ['yourbuddy-harbor/venv/bin/harbor-dsh', '--help'],
  ]) {
    execFileSync(join(resources, file), [flag], { env, cwd: root, timeout: 30000 })
  }
  execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
  console.log('PASS: packaged dsh, pnpm and Harbor commands leave the application signature intact')
  console.log('PASS: DMG install, application signature and ID, first run with external proxy requests denied, bundled help, both presets, Pomodoro start and pause, cold restart')
} finally {
  try {
    await electron?.close()
  } finally {
    signIn?.close()
    denied.close()
  }
}
