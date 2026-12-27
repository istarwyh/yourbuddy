/** Adapt the plugin's Node CLI to one native Ego Lite invocation. */
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { discover, nativeEnv, probe, sdk } from './native.mjs'

const [command, ...flags] = process.argv.slice(2)
// The plugin sends --stop during startup. The user owns this app and all its windows.
if (command === '--stop') process.exit(0)

const { cli, app } = discover()
if (!cli) throw new Error('Finish setting up Ego Lite and reopen YourBuddy.')
if (command === '--status') {
  if (!await probe(cli)) throw new Error('Ego Lite did not answer the task-space probe.')
  console.log('Ego Lite ready')
} else {
  if (command !== 'nodejs' && command !== '--open') throw new Error('Ego Lite requires one-shot nodejs mode.')
  const activate = command === '--open'
  const child = spawn(activate ? '/usr/bin/open' : cli,
    activate ? ['-a', app ?? 'ego lite'] : ['nodejs', '--sdk-path', sdk, ...flags],
    { env: nativeEnv(), stdio: [activate ? 'ignore' : 'inherit', 'inherit', 'pipe'] })
  // The macOS CLI writes console.log to stderr. Forward plugin records and plain JSON results.
  const lines = createInterface({ input: child.stderr, crlfDelay: Infinity })
  lines.on('line', line => {
    if (/^(@@DSH_RESULT@@|@@EGO_TARGET@@|\s*[\[{])/.test(line)) console.log(line)
    else console.error(line)
  })
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal))
  child.on('error', error => { console.error(error.message) })
  child.on('close', code => { process.exitCode = code ?? 1 })
}
