import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { offerEgoLite, stageEgoLite } from './ego-lite/install.mjs'

const appName = 'ego lite.app'
const cli = 'Contents/Frameworks/ego Framework.framework/Versions/Current/Helpers/ego-browser'

async function fixture(t, { choice = 'install', onCopy, onDetach, missingCLI } = {}) {
  const applicationsDir = await mkdtemp(join(await realpath(tmpdir()), 'ego installer '))
  t.after(() => rm(applicationsDir, { recursive: true, force: true }))
  const calls = []
  let volume
  const run = async (file, args, signal) => {
    signal.throwIfAborted()
    calls.push(file)
    switch (file) {
      case '/usr/bin/osascript':
        assert.match(args[1], /安装 Ego Lite/)
        assert.match(args[1], /Install Ego Lite/)
        assert.match(args[1], /Use Chrome/)
        assert.match(args[1], /default button 2 cancel button 1 giving up after 20/)
        return choice
      case '/usr/bin/curl':
        assert.equal(args.at(-1), 'https://cdn.ego.app/setup/macos/arm64/egolite.dmg')
        await writeFile(args[args.indexOf('--output') + 1], 'image', { flag: 'wx' })
        return
      case '/usr/bin/hdiutil':
        if (args[0] === 'attach') {
          assert.equal(await readFile(args[1], 'utf8'), 'image')
          assert.ok(args.includes('-readonly'))
          volume = args[args.indexOf('-mountpoint') + 1]
          assert.equal(dirname(volume), applicationsDir)
        } else {
          assert.deepEqual(args.slice(0, 2), ['detach', volume])
          await onDetach?.()
        }
        return
      case '/usr/bin/ditto':
        assert.equal(args[0], join(volume, appName))
        for (const executable of ['Contents/MacOS/ego lite', ...(missingCLI ? [] : [cli])]) {
          const path = join(args[1], executable)
          await mkdir(dirname(path), { recursive: true })
          await writeFile(path, 'executable', { mode: 0o755 })
        }
        await onCopy?.(signal)
        return
      case '/usr/bin/open':
        assert.deepEqual(await readdir(applicationsDir), [appName])
        assert.deepEqual(args, [join(applicationsDir, appName)])
        assert.equal(await readFile(join(args[0], cli), 'utf8'), 'executable')
        return
      default:
        assert.fail('unexpected command ' + file)
    }
  }
  return { applicationsDir, calls, run }
}

test('choosing Chrome or letting the dialog expire skips the download', async t => {
  const options = await fixture(t, { choice: 'chrome' })
  assert.equal(await offerEgoLite(options), false)
  assert.deepEqual(options.calls, ['/usr/bin/osascript'])
  assert.deepEqual(await readdir(options.applicationsDir), [])
})

test('approval installs and launches the native app only after detaching the image', {
  skip: process.platform === 'win32' && 'Publishing the macOS app uses POSIX directory rename.',
}, async t => {
  const options = await fixture(t)
  assert.equal(await offerEgoLite(options), true)
  assert.deepEqual(options.calls, [
    '/usr/bin/osascript', '/usr/bin/curl', '/usr/bin/hdiutil',
    '/usr/bin/ditto', '/usr/bin/hdiutil', '/usr/bin/open',
  ])
})

test('a competing install keeps its files and prevents launch', async t => {
  const options = await fixture(t)
  const existing = join(options.applicationsDir, appName)
  await mkdir(existing)
  await writeFile(join(existing, 'owner'), 'other')
  await assert.rejects(stageEgoLite(options), { code: 'EEXIST' })
  assert.deepEqual(await readdir(existing), ['owner'])
  assert.deepEqual(await readdir(options.applicationsDir), [appName])
  assert.ok(!options.calls.includes('/usr/bin/open'))
})

test('cancellation during copy still detaches the image and removes staged files', async t => {
  const controller = new AbortController()
  const cancelled = new Error('request cancelled')
  const options = await fixture(t, {
    onCopy(signal) {
      controller.abort(cancelled)
      signal.throwIfAborted()
    },
  })
  await assert.rejects(offerEgoLite({ ...options, signal: controller.signal }), cancelled)
  assert.deepEqual(options.calls.slice(-2), ['/usr/bin/ditto', '/usr/bin/hdiutil'])
  assert.deepEqual(await readdir(options.applicationsDir), [])
})

test('a missing CLI prevents publication and launch', async t => {
  const options = await fixture(t, { missingCLI: true })
  await assert.rejects(offerEgoLite(options), { code: 'ENOENT' })
  assert.deepEqual(await readdir(options.applicationsDir), [])
  assert.equal(options.calls.at(-1), '/usr/bin/hdiutil')
})

test('a failed detach preserves the original copy error and clears unmounted directories', async t => {
  const copyError = new Error('copy failed')
  const detachError = new Error('detach failed')
  const options = await fixture(t, {
    onCopy() { throw copyError },
    onDetach() { throw detachError },
  })
  await assert.rejects(stageEgoLite(options), {
    name: 'AggregateError', cause: copyError, errors: [copyError, detachError],
  })
  assert.deepEqual(await readdir(options.applicationsDir), [])
})
