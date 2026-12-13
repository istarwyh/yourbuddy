/** Exercise the detached installer and LaunchServices with disposable macOS applications. */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'

// Each bundle writes its own version beside the receipt. A launch without the requested
// acknowledgement simulates an app exiting before the workspace can mount.
const probe = `
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
int main(void) {
  const char *base = getenv("YOURBUDDY_DATA_DIR");
  if (!base || chdir(base)) return 1;
  FILE *out = fopen("launched", "a");
  if (!out) return 1;
  fputs(VERSION "\\n", out);
  fclose(out);
  if (access("ack", F_OK) == 0) return rename("ack", "receipt");
  return 0;
}
`

async function bundle(directory, name, version, id) {
  const app = join(directory, name + '.app')
  const contents = join(app, 'Contents')
  const executable = join(contents, 'MacOS', 'Probe')
  await mkdir(join(contents, 'MacOS'), { recursive: true })
  const info = join(contents, 'Info.plist')
  await writeFile(info, JSON.stringify({
    CFBundleIdentifier: id, CFBundleExecutable: 'Probe', CFBundlePackageType: 'APPL',
    CFBundleVersion: version, CFBundleShortVersionString: version, LSBackgroundOnly: true,
  }))
  execFileSync('/usr/bin/plutil', ['-convert', 'xml1', info])
  execFileSync('/usr/bin/xcrun', ['clang', '-x', 'c', '-', `-DVERSION="${version}"`, '-o', executable], { input: probe })
  execFileSync('/usr/bin/codesign', ['--sign', '-', app], { stdio: 'pipe' })
  return app
}

test('the macOS handoff waits for exit, preserves the backup and restores a failed boot', {
  skip: process.platform !== 'darwin', timeout: 60000,
}, async t => {
  const root = await mkdtemp(join(tmpdir(), 'yourbuddy-swap-'))
  t.after(() => rm(root, { force: true, recursive: true }))
  const helper = join(root, 'swap')
  execFileSync('/usr/bin/xcrun', ['swiftc', '-O', '-o', helper, join(import.meta.dirname, 'Swap.swift')])
  const version = app => execFileSync('/usr/bin/plutil', [
    '-extract', 'CFBundleShortVersionString', 'raw', join(app, 'Contents', 'Info.plist'),
  ], { encoding: 'utf8' }).trim()

  const previous = '1.0.0'
  const next = '1.0.1'
  for (const { scenario, command, expected, failure } of [
    { scenario: 'quit', command: 'quit', expected: '' },
    { scenario: 'restart', command: 'restart', expected: '1.0.1\n' },
    { scenario: 'rollback', command: 'restart', expected: '1.0.1\n1.0.0\n', failure: /rolledBack/ },
    { scenario: 'restore', command: 'restore', expected: '1.0.0\n' },
    { scenario: 'other-bundle', command: 'quit', expected: '', failure: /changedBundle/ },
  ]) {
    const home = join(root, scenario)
    const stage = join(home, '.update')
    const id = 'com.example.yourbuddy-' + randomUUID().toLowerCase()
    const from = command === 'restore' ? next : previous
    const to = command === 'restore' ? previous : next
    const current = await bundle(home, 'Swap Probe', from, id)
    const staged = await bundle(stage, 'Swap Probe', to, scenario === 'other-bundle' ? id + '.other' : id)
    const receipt = join(home, 'receipt')
    const installed = join(stage, 'swap')
    await copyFile(helper, installed)
    const record = { installed: previous, target: next, attempted: true, workspaceMounted: true }
    if (scenario === 'restart') await writeFile(join(home, 'ack'), JSON.stringify(record))
    await writeFile(receipt, JSON.stringify({ ...record, target: '0.9.0' }))
    const parent = spawn('/bin/cat', [], { stdio: ['pipe', 'ignore', 'ignore'] })
    await once(parent, 'spawn')
    const child = spawn(installed, [String(parent.pid), current, staged, receipt,
      record.installed, record.target, command], {
      cwd: home,
      env: { PATH: '/usr/bin:/bin', HOME: home, CFFIXED_USER_HOME: home, YOURBUDDY_DATA_DIR: home },
      timeout: 12000,
    })
    let error = ''
    child.stderr.on('data', chunk => { error += chunk })
    const closed = once(child, 'close')
    try {
      await delay(300)
      assert.equal(version(current), from)
    } finally {
      parent.stdin.end()
    }
    const [code, signal] = await closed
    assert.equal(signal, null, scenario + ' timed out')
    assert.equal(code, failure ? 1 : 0, scenario + ' ' + error)
    if (failure) assert.match(error, failure)
    assert.equal(version(current), failure ? from : to)
    assert.equal(version(staged), failure ? to : from)
    const launches = async () => {
      try { return await readFile(join(home, 'launched'), 'utf8') }
      catch (error) {
        if (error.code !== 'ENOENT') throw error
        return ''
      }
    }
    const deadline = Date.now() + 3000
    while (await launches() !== expected && Date.now() < deadline) await delay(30)
    assert.equal(await launches(), expected)
  }
})
