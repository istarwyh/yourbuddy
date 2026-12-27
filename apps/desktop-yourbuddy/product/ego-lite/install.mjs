/** One-time, user-approved installation of native Ego Lite on Apple Silicon. */
import { spawn } from 'node:child_process'
import { constants } from 'node:fs'
import { access, mkdir, mkdtemp, realpath, rename, rm, rmdir, stat } from 'node:fs/promises'
import { homedir } from 'node:os'
import { basename, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const imageUrl = 'https://cdn.ego.app/setup/macos/arm64/egolite.dmg'
const appName = 'ego lite.app'
const dialog = `
if (user locale of (system info)) starts with "zh" then
  set installLabel to "安装 Ego Lite"
  set chromeLabel to "使用 Chrome"
  set promptText to "要使用 Ego Lite 打开网页吗？YourBuddy 会下载官方应用并安装到你的「应用程序」文件夹。首次启动后，请在 Ego Lite 中完成设置。也可以继续使用 Chrome。"
else
  set installLabel to "Install Ego Lite"
  set chromeLabel to "Use Chrome"
  set promptText to "Use Ego Lite for browser tasks? YourBuddy will download the official app to your Applications folder. Finish setup in Ego Lite when it first opens. You can also continue using Chrome."
end if
try
  set choiceResult to display dialog promptText with title "YourBuddy" buttons {chromeLabel, installLabel} default button 2 cancel button 1 giving up after 20
  if not (gave up of choiceResult) and (button returned of choiceResult is installLabel) then return "install"
on error number -128
  return "chrome"
end try
return "chrome"`

// Abort requests kill the command. The close event also waits for its file handles.
function command(file, args, signal) {
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const child = spawn(file, args, {
      signal, killSignal: 'SIGKILL', stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: '/usr/bin:/bin:/usr/sbin:/sbin', HOME: homedir() },
    })
    let failure
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk })
    child.once('error', error => { failure = error })
    child.once('close', (code, killedBy) => {
      if (signal.aborted) reject(signal.reason)
      else if (failure) reject(failure)
      else if (code !== 0) reject(new Error(`${basename(file)} failed (${code ?? killedBy}) ${stderr.trim()}`))
      else resolve(stdout.trim())
    })
  })
}

async function removeMountPoint(volume, signal) {
  // Disk Arbitration may remove the mount point or release it just after detach.
  for (;;) {
    try {
      await rmdir(volume)
      return
    } catch (error) {
      if (error.code === 'ENOENT') return
      if (error.code !== 'EBUSY' || signal.aborted) throw error
      await delay(100, undefined, { signal })
    }
  }
}

async function copyFromImage(applicationsDir, image, staged, run, signal) {
  // Keep the mount outside the tree removed recursively after cancellation.
  const device = (await stat(applicationsDir)).dev
  const volume = await mkdtemp(join(await realpath(applicationsDir), '.yourbuddy-ego-volume-'))
  const failures = []
  let attached = false
  try {
    await run('/usr/bin/hdiutil', ['attach', image, '-readonly', '-nobrowse', '-mountpoint', volume], signal)
    attached = true
    await run('/usr/bin/ditto', [join(volume, appName), staged], signal)
  } catch (error) {
    failures.push(error)
  }
  const cleanup = AbortSignal.timeout(18_000)
  try {
    // hdiutil can finish mounting just before cancellation interrupts the client.
    if (attached || (await stat(volume)).dev !== device) {
      await run('/usr/bin/hdiutil', ['detach', volume, '-force'], cleanup)
    }
  } catch (error) {
    failures.push(error)
  }
  try {
    await removeMountPoint(volume, cleanup)
  } catch (error) {
    failures.push(error)
  }
  if (failures.length === 1) throw failures[0]
  if (failures.length > 1) throw new AggregateError(failures, failures[0].message, { cause: failures[0] })
}

/**
 * Download and stage the native app without opening it or importing a profile.
 * @param {object} options - Destination Applications directory, optional abort signal and command runner.
 * @returns {Promise<string>} Installed app path. An existing destination is never replaced.
 */
export async function stageEgoLite({ applicationsDir, signal = AbortSignal.timeout(60_000), run = command }) {
  signal.throwIfAborted()
  await mkdir(applicationsDir, { recursive: true })
  const work = await mkdtemp(join(applicationsDir, '.yourbuddy-ego-install-'))
  const target = join(applicationsDir, appName)
  try {
    const image = join(work, 'ego.dmg')
    const staged = join(work, appName)
    await run('/usr/bin/curl', ['-q', '--fail', '--location', '--silent', '--show-error',
      '--proto', '=https', '--output', image, imageUrl], signal)
    await copyFromImage(applicationsDir, image, staged, run, signal)
    await access(join(staged, 'Contents/MacOS/ego lite'), constants.X_OK)
    await access(join(staged, 'Contents/Frameworks/ego Framework.framework/Versions/Current/Helpers/ego-browser'), constants.X_OK)
    signal.throwIfAborted()
    // Claim the destination exclusively, then replace our empty directory on the same volume.
    await mkdir(target)
    try {
      signal.throwIfAborted()
      await rename(staged, target)
    } catch (error) {
      await rmdir(target)
      throw error
    }
    return target
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

/**
 * Offer Ego Lite, install it in the user's Applications folder and open first-run setup.
 * @param {object} options - Caller cancellation and optional test directory and command runner.
 * @returns {Promise<boolean>} True after launch, false for Chrome or timeout. Other failures propagate.
 */
export async function offerEgoLite({ signal, applicationsDir = join(homedir(), 'Applications'), run = command }) {
  const deadline = AbortSignal.timeout(60_000)
  const budget = signal ? AbortSignal.any([signal, deadline]) : deadline
  const prompt = AbortSignal.any([budget, AbortSignal.timeout(22_000)])
  try {
    budget.throwIfAborted()
    const choice = await run('/usr/bin/osascript', ['-e', dialog], prompt)
    if (choice !== 'install') return false
    const app = await stageEgoLite({ applicationsDir, signal: budget, run })
    await run('/usr/bin/open', [app], budget)
    return true
  } catch (error) {
    signal?.throwIfAborted()
    if (error === deadline.reason || error === prompt.reason) return false
    throw error
  }
}
