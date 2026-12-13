/** Upgrade a disposable macOS installation from a loopback GitHub release and reopen its profile. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, createPrivateKey } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, readFile, readdir, realpath, stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { gt } from 'semver'
import { verifyWorkbench } from './product/workbench-smoke.mjs'
import { signedNotes } from './update/release.mjs'

const [source, dmg, playwrightModule, testKey] = process.argv.slice(2)
if (!source || !dmg || !playwrightModule || !testKey) {
  throw new Error('Usage: node smoke-auto-update.mjs <older .app> <newer DMG> <Playwright module directory> <test private key PEM>')
}
const version = /^yourbuddy-desktop-(\d+\.\d+\.\d+)-mac-arm64(?:-local)?\.dmg$/u.exec(basename(dmg))?.[1]
assert.ok(version, 'Use a versioned YourBuddy Desktop DMG')
const { _electron } = createRequire(import.meta.url)(resolve(playwrightModule))
const home = await mkdtemp(join(tmpdir(), 'yourbuddy-auto-update-'))
const data = join(home, 'Library', 'Application Support', 'YourBuddy Desktop')
const userData = join(data, 'electron-user-data')
const desktop = join(userData, 'desktop')
const receipt = join(desktop, 'yourbuddy-prepared-update.json')
const stageRecord = 'yourbuddy-dmg-stage.json'
const stages = async () => (await readdir(home)).filter(name => name.startsWith('.yourbuddy-update-'))
const journal = join(home, 'journal')
const app = join(home, 'YourBuddy Desktop.app')
const plist = join(app, 'Contents/Info.plist')
const installedVersion = () => execFileSync('/usr/bin/plutil', [
  '-extract', 'CFBundleShortVersionString', 'raw', plist,
], { encoding: 'utf8' }).trim()
const verifySignature = () => execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', app])
console.log('YourBuddy update evidence:', home)
execFileSync('/bin/cp', ['-cR', resolve(source), app])
verifySignature()
const previous = installedVersion()
assert.ok(gt(version, previous), 'The DMG version must be newer than the installed version')

const origin = 'http://127.0.0.1:4177'
const name = 'yourbuddy-desktop-' + version + '-mac-arm64.dmg'
const { size } = await stat(dmg)
const hash = createHash('sha256')
for await (const chunk of createReadStream(dmg)) hash.update(chunk)
const sha256 = hash.digest('hex')
const body = signedNotes('Local upgrade', { version, size, sha256 }, createPrivateKey(await readFile(testKey)))
const release = JSON.stringify({
  tag_name: 'yourbuddy-electron-v' + version,
  draft: false, prerelease: false, body,
  assets: [{ name, size, state: 'uploaded', digest: 'sha256:' + sha256, browser_download_url: origin + '/' + name }],
})
let checks = 0
let downloads = 0
const feed = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/latest') {
    checks++
    response.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    response.end(release)
  } else if (request.method === 'GET' && request.url === '/' + name) {
    downloads++
    response.writeHead(200, { 'Content-Length': size, 'Content-Type': 'application/octet-stream' })
    void pipeline(createReadStream(dmg), response).catch(error => { console.error('Update transfer interrupted', error) })
  } else {
    response.writeHead(404).end()
  }
})

async function waitFor(read, description, timeout = 60000) {
  const until = Date.now() + timeout
  do {
    const value = await read()
    if (value) return value
    await delay(200)
  } while (Date.now() < until)
  assert.fail(description)
}

async function openWorkbench(electron) {
  const active = await electron.evaluate(({ app }) => app.getPath('userData'))
  assert.equal(await realpath(active), await realpath(userData))
  return waitFor(async () => {
    for (const page of electron.windows()) {
      const button = name => page.getByRole('button', { name }).first()
      if (await button(/Add API Key|添加 API Key/).isVisible()) {
        await button(/Add API Key|添加 API Key/).click()
        await button(/Set up later|稍后配置/).click()
      } else if (await button(/YourBuddy Help|YourBuddy 帮助/).isVisible()) return page
    }
  }, 'The packaged workbench did not open')
}

async function launch(reopening) {
  const requestsBeforeLaunch = checks
  const electron = await _electron.launch({
    executablePath: join(app, 'Contents/MacOS/YourBuddy Desktop'),
    cwd: home, chromiumSandbox: true, timeout: 60000,
    args: ['--lang=en-US', '--proxy-server=' + origin],
    env: {
      PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'en_US.UTF-8',
      HOME: home, CFFIXED_USER_HOME: home, YOURBUDDY_DATA_DIR: data,
      DSH_DESKTOP_DIAGNOSTIC_FILE: join(home, 'startup-error.log'),
      DSH_DESKTOP_UPDATE_JOURNAL_DIR: journal,
      NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: origin, HTTP_PROXY: origin, NO_PROXY: '127.0.0.1,localhost,::1',
    },
  })
  const child = electron.process()
  try {
    const page = await openWorkbench(electron)
    assert.equal(await electron.evaluate(({ app }) => app.getVersion()), reopening ? version : previous)
    const menu = await electron.evaluate(({ Menu }) => Menu.getApplicationMenu().items[0].submenu.items
      .filter(item => item.visible && item.enabled).map(item => item.label))
    assert.ok(menu.some(label => /^(Check for Updates|检查更新)…$/u.test(label)), JSON.stringify(menu))
    assert.equal(await page.evaluate(() => window.dshDesktop.updates.channels === undefined), true)
    await verifyWorkbench(page, home, reopening)
    if (reopening) {
      await page.getByRole('button', { name: /^(Account menu|账号菜单)$/ }).first().click()
      await page.getByText(/^(Settings|设置)$/).first().click()
      await page.locator('[aria-labelledby="dpw-network-proxy-title"] select:enabled').waitFor()
      assert.equal(await page.getByText(/^(Update channel|更新渠道|更新通道)$/).count(), 0)
      await page.keyboard.press('Escape')
    }
    await waitFor(() => checks > requestsBeforeLaunch, 'The app did not check the release on startup')
    await waitFor(async () => {
      const state = await page.evaluate(() => window.dshDesktop.updates.status())
      assert.notEqual(state.phase, 'error', JSON.stringify(state))
      return reopening ? state.phase === 'idle' : state.phase === 'ready' && state.version === version
    }, 'The updater did not reach the expected phase', 300000)
    assert.equal(downloads, 1, 'The application must download the DMG exactly once')
    await waitFor(async () => {
      try {
        const entry = JSON.parse(await readFile(receipt, 'utf8'))
        return entry.installed === previous && entry.target === version && entry.attempted === reopening
          && Boolean(entry.workspaceMounted) === reopening
      } catch (error) { if (error.code !== 'ENOENT') throw error }
    }, 'The update receipt did not reflect the expected phase')
    if (reopening) {
      await waitFor(async () => (await stages()).length === 0 && !(await readdir(desktop)).includes(stageRecord),
        'The staging directory or ledger survived workspace acknowledgement')
    } else {
      const stage = JSON.parse(await readFile(join(desktop, stageRecord), 'utf8'))
      assert.equal(stage.phase, 'ready')
      assert.deepEqual(await stages(), [stage.folder])
    }
    assert.equal(installedVersion(), reopening ? version : previous)
  } finally {
    // Playwright closes the Electron application through app.quit(), including the normal task lock.
    await electron.close()
  }
  assert.equal(child.exitCode, 0)
  assert.equal(child.signalCode, null)
}

await new Promise((resolve, reject) => feed.once('error', reject).listen(4177, '127.0.0.1', resolve))
try {
  await launch(false)
  await waitFor(() => installedVersion() === version, 'Normal quit did not replace the application')
  verifySignature()
  console.log('PASS: background check and single DMG download, quit-time replacement from', previous, 'to', version)
  await launch(true)
  const records = (await readdir(journal)).filter(name => name.endsWith('.jsonl'))
  assert.equal(records.length, 2, 'Normal quit must leave the app closed until its next launch')
  const lines = await Promise.all(records.map(file => readFile(join(journal, file), 'utf8')))
  const events = lines.flatMap(log => log.trim().split('\n').map(line => JSON.parse(line)))
  assert.ok(events.some(entry => entry.version === previous && entry.event === 'install-confirmed'))
  assert.ok(events.some(entry => entry.version === version && entry.event === 'updated-workspace-mounted'))
  assert.equal(downloads, 1)
  verifySignature()
  console.log('PASS: workspace boot acknowledged, stage removed, profile and branding preserved, no duplicate download')
  console.log('PASS: Check for Updates is in the app menu and preview channels are hidden')
} finally {
  feed.closeAllConnections()
  await new Promise(resolve => feed.close(resolve))
}
