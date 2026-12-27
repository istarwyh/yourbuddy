/** First-use selection, profile migration and the native CLI protocol. */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { desktopBrowser } from './ego-lite/runtime.mjs'

const bundled = '/bundle/runtime/ego-linux/bin/ego-browser.mjs'
const cli = '/Applications/ego lite.app/Contents/Helpers/ego-browser'
const defaults = { egoBin: bundled, idleTimeoutMin: 7, residentExecutor: true, disableFrameRelay: false }
const legacy = {
  egoBin: join('/dsh', 'ego-lite/ego-cli.mjs'),
  idleTimeoutMin: 0, residentExecutor: false, disableFrameRelay: true, isolateSpaces: false,
}

function fixture(options = {}, config = {}) {
  let dispose
  const ctx = { effect: setup => { dispose = setup() } }
  const base = { ...defaults, ...config }
  const cfg = desktopBrowser(base, config, ctx, bundled, {
    home: '/dsh', arch: 'arm64', platform: 'darwin', chrome: '',
    detect: () => ({ cli }), ready: async path => path === cli, ...options,
  })
  return { cfg, base, dispose }
}

test('the first action reuses native Ego Lite and keeps Chrome lifecycle controls inactive', async () => {
  for (const config of [{}, legacy]) {
    const { cfg } = fixture({}, config)
    assert.equal(cfg.browserPending, true)
    await cfg.selectBrowser()
    assert.match(cfg.egoBin, /\/yourbuddy\/bridge\.mjs$|\/ego-lite\/bridge\.mjs$/)
    assert.equal(cfg.nativeWindow, true)
    assert.equal(cfg.browserPending, false)
    assert.equal(cfg.residentExecutor, false)
    assert.equal(cfg.idleTimeoutMin, 0)
    assert.equal(cfg.disableFrameRelay, true)
  }
})

test('concurrent first actions share one install offer and pick up the newly registered CLI', async () => {
  let installed = false
  let offers = 0
  const { cfg } = fixture({
    detect: () => installed ? { cli } : {},
    offer: async () => { offers++; installed = true; return true },
  })
  assert.equal(cfg.egoBin, bundled)
  assert.equal(offers, 0)
  await Promise.all([cfg.selectBrowser(), cfg.selectBrowser()])
  assert.equal(offers, 1)
  assert.equal(cfg.nativeWindow, true)
  installed = false
  await cfg.selectBrowser()
  assert.notEqual(cfg.egoBin, bundled)
})

test('decline, failed install, incomplete onboarding and unreachable CLI keep subsequent calls on Chrome', async () => {
  for (const [detect, offer, ready, expectedOffers] of [
    [{}, false, true, 1], [{}, new Error('offline'), true, 1],
    [{ app: 'ego lite.app' }, true, true, 0], [{ cli }, true, false, 0], [{ cli }, true, new Error('offline'), 0],
  ]) {
    let offers = 0
    let registered = false
    const { cfg } = fixture({
      detect: () => registered ? { cli } : detect,
      offer: async () => { offers++; if (offer instanceof Error) throw offer; return offer },
      ready: async () => { if (ready instanceof Error) throw ready; return registered || ready },
    })
    await cfg.selectBrowser()
    registered = true
    await cfg.selectBrowser()
    assert.equal(offers, expectedOffers)
    assert.equal(cfg.egoBin, bundled)
    assert.equal(cfg.nativeWindow, false)
    assert.equal(cfg.disableFrameRelay, false)
    assert.equal(cfg.idleTimeoutMin, 7)
    assert.equal(cfg.residentExecutor, true)
  }
  const { cfg } = fixture({ ready: async () => false }, legacy)
  await cfg.selectBrowser()
  assert.equal(cfg.egoBin, bundled)
  assert.equal(cfg.disableFrameRelay, false)
})

test('custom commands, explicit Chrome, isolation and unsupported platforms retain upstream behavior', () => {
  for (const config of [{ egoBin: '/custom.mjs' }, { ...legacy, idleTimeoutMin: 4 },
    { chromePath: '/Chrome' }, { headless: true }, { isolateSpaces: true }]) {
    const { cfg, base } = fixture({}, config)
    assert.equal(cfg, base)
  }
  for (const options of [{ platform: 'linux' }, { arch: 'x64' }, { chrome: '/Chromium' }]) {
    const { cfg, base } = fixture(options)
    assert.equal(cfg, base)
  }
})

test('disposal cancels first-use setup without dispatching to a second browser', async () => {
  const { cfg, dispose } = fixture({
    detect: () => ({}),
    offer: ({ signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
  })
  const pending = cfg.selectBrowser()
  dispose()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(cfg.browserPending, true)
})

test('the native bridge forwards SDK records from stderr and never forwards --stop', {
  skip: process.platform === 'win32',
}, async t => {
  const home = await mkdtemp(join(tmpdir(), 'ego bridge '))
  t.after(() => rm(home, { recursive: true, force: true }))
  const bin = join(home, '.local/bin')
  await mkdir(bin, { recursive: true })
  await writeFile(join(bin, 'ego-browser'), [
    '#!/bin/sh', 'set -e',
    'test "$1" = nodejs && test "$2" = --sdk-path || exit 3',
    'case "$3" in */runtime/ego-browser/dist/out/index.js) ;; *) exit 4 ;; esac',
    'test -z "$EGO_LINUX_CHROME" && test -z "$ELECTRON_RUN_AS_NODE" || exit 5',
    'if [ "$#" -gt 3 ]; then echo YB_EGO_READY >&2; exit; fi',
    'read -r line', 'test "$line" = sample || exit 6',
    'echo "@@EGO_TARGET@@tab" >&2', 'echo \'@@DSH_RESULT@@{"ok":true}\' >&2',
  ].join('\n') + '\n', { mode: 0o755 })
  const { cfg } = fixture()
  function run(command) {
    const result = spawnSync(process.execPath, [cfg.egoBin, command], {
      env: { HOME: home, EGO_LINUX_CHROME: 'unused', ELECTRON_RUN_AS_NODE: '1' },
      encoding: 'utf8', input: 'sample\n', timeout: 10000,
    })
    assert.equal(result.status, 0, result.stderr)
    return result.stdout.trim()
  }
  assert.equal(run('--stop'), '')
  assert.equal(run('--status'), 'Ego Lite ready')
  assert.equal(run('nodejs'), '@@EGO_TARGET@@tab\n@@DSH_RESULT@@{"ok":true}')
})
