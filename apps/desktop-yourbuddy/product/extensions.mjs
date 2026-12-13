/** Prepare the bundled diagnostics, Agent Browser and Harbor for the Desktop Host. */
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { unpackRelease } from './release-package.mjs'

const source = resolve(import.meta.dirname, '../../desktop-tauri/product')
const store = '@deepseek-ai/dsh-client-store'

function edit(file, replacements) {
  let contents = readFileSync(file, 'utf8')
  for (const [old, replacement] of replacements) {
    const next = typeof old === 'string' ? contents.replaceAll(old, replacement) : contents.replace(old, replacement)
    if (next === contents) throw new Error(`Missing Desktop adaptation in ${file}: ${old}`)
    contents = next
  }
  writeFileSync(file, contents)
}

function configure(directory, version, external, adapt) {
  const path = join(directory, 'package.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.dsh.client.external = external
  const peers = manifest.peerDependencies
  for (const name of Object.keys(peers)) {
    if (name.startsWith('@deepseek-ai/dsh-')) peers[name] = version
    if (name === 'react' || name === 'react-dom') {
      peers[name] = '^19.3.1'
      manifest.peerDependenciesMeta ??= {}
      manifest.peerDependenciesMeta[name] = { optional: true }
    }
  }
  adapt(manifest)
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`)
}

/**
 * Stage the two distinct context plugins and the desktop browser and evaluation tools.
 * @param {string} staging - Temporary product package directory.
 * @param {string} version - Version of the assembled DSH runtime.
 * @returns {string[]} Directories containing full profile bundles.
 */
export function prepareExtensions(staging, version) {
  const context = join(staging, 'context')
  const doctor = join(staging, 'context-doctor')
  const browser = join(staging, 'ego-browser')
  const harbor = join(staging, 'harbor-evolution')
  for (const name of ['ego-browser', 'context-doctor', 'harbor-evolution']) {
    cpSync(join(source, name), join(staging, name), { recursive: true })
  }
  unpackRelease('dsh-context@0.94.1', context)
  const primitives = '@deepseek-ai/dsh-client-ui-primitives'
  configure(context, version, ['react', 'react-dom', 'react/jsx-runtime', `${primitives}/client`], manifest => {
    delete manifest.scripts.prepare
    manifest.dsh.client.inject.push(primitives)
  })
  edit(join(context, 'lib/client.js'), [[`"${primitives}"`, `"${primitives}/client"`]])
  configure(doctor, version, ['react', 'react/jsx-runtime', store], manifest => {
    manifest.dsh.client.inject = manifest.dsh.client.inject.filter(name => name !== store)
  })
  configure(browser, version, ['react', store], manifest => {
    delete manifest.peerDependencies['@deepseek-ai/dsh-client-ui-settings-plugins']
    delete manifest.peerDependencies[store]
    delete manifest.dependencies.schemastery
    delete manifest.peerDependencies.schemastery
    delete manifest.peerDependenciesMeta.schemastery
    manifest.dependencies['@deepseek-ai/schemastery'] = '3.20.0'
    manifest.dsh.client.inject = [
      '@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-ui-plugin-manager', '@deepseek-ai/dsh-client-ui-settings',
    ]
  })
  edit(join(browser, 'lib/client.js'), [
    ['"settings.plugin.item"', '"plugins.bundle.config"'],
    ['key: SETTINGS_NS,', 'key: "dsh-ego-browser",'],
    ['ctx.slots.inject("plugins.bundle.config",', `ctx.slots.inject("settings.section", () => ctx.slots.register({
      name: "settings.section", id: SETTINGS_NS, order: 22,
      label: () => ctx.locale.bind(SETTINGS_NS)("title"),
      locale: SETTINGS_NS,
      inject: () => ({ controller, useSnapshot })
    }, EgoBrowserCard));
    ctx.slots.inject("plugins.bundle.config",`],
  ])
  // Executables launched by the browser plugin must use on-disk paths.
  edit(join(browser, 'lib/index.js'), [
    // DSH 0.3 owns the live Loader config. The old settings.register() does not exist anymore.
    ['import z from "schemastery";', 'import z from "@deepseek-ai/schemastery";'],
    ['const Config = Config$1;', 'const Config = Config$1.volatile();'],
    [/const SHARED_SCOPE_KEY = Symbol\.for\("dsh-ego-browser.settings-scope"\);[\s\S]*?(?=\/\/#endregion)/, ''],
    [/function apply\(ctx, config = \{\}\) \{\s+const bridge = installEgoBrowserSettings\([\s\S]*?(?=const ffmpegManager =)/,
      `function apply(ctx, liveConfig) {
    const config = liveConfig.get()
    const bridge = {
      source: () => liveConfig.get(),
      onChange: listener => ctx.on("settings/document-updated", id => {
        if (id === SETTINGS_NAMESPACE) listener()
      })
    }
    `],
    // DSH supplies the admitted Peer for both Desktop and browser requests.
    ['const isTrustedRequest = (req) => /(?:^|;\\s*)dsh-auth-[^=]+=/.test(String(req.headers.cookie ?? ""));', ''],
    ['const guardHandler = (handler) => async (req, resRaw) => {', 'const guardHandler = (handler) => async (req, resRaw, peer) => {'],
    ['if (!isTrustedRequest(req)) {', 'if (peer === undefined) {'],
    // The first navigation in a new task space can start with no active tab.
    ['const __existing = __tabs.find(',
      'if (!__tabs.length) await browser.switchTab((await globalThis.ego.createTab("about:blank")).targetId); const __existing = __tabs.find('],
    ['fileURLToPath(new URL("../bin/', 'executablePath(new URL("../bin/'],
    ['fileURLToPath(new URL("../runtime/', 'executablePath(new URL("../runtime/'],
    ['const WORKER_BIN =', 'function executablePath(url) { return fileURLToPath(url).replace("/app.asar/", "/app.asar.unpacked/") }\nconst WORKER_BIN ='],
  ])
  configure(harbor, version, ['react'], manifest => {
    manifest.dependencies['@deepseek-ai/schemastery'] = '3.20.0'
  })
  edit(join(harbor, 'index.js'), [
    ["const candidate = path.join(checkoutPythonPackage, '.venv', 'bin', name)",
      "const candidate = path.resolve(packageDir, '../../../../yourbuddy-harbor/venv/bin', name)"],
  ])
  return [context, doctor, browser, harbor]
}

/**
 * Use the matching relocatable Python environment from the original offline distribution.
 * @param {string} root - Persistent build target directory, separate from application data.
 * @returns {string} Directory copied to the app's Resources alongside app.asar.
 */
export function prepareHarborRuntime(root) {
  const archive = 'yourbuddy-harbor-152fd4af53c02fc5ada1469f842ae1600976038ac48afb91844eb2a6062aa469-darwin-arm64.tar.zst'
  const destination = join(root, archive.replace('.tar.zst', ''))
  if (existsSync(join(destination, 'venv/bin/harbor-dsh'))) return destination
  const scratch = mkdtempSync(join(root, 'harbor-'))
  try {
    const url = `https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-v0.4.19/${archive}`
    const payload = join(scratch, 'runtime')
    mkdirSync(payload)
    execFileSync('curl', ['--fail', '--location', '--retry', '3', '--silent', '--show-error', url, '-o', join(scratch, archive)])
    execFileSync('tar', ['-xf', join(scratch, archive), '-C', payload])
    renameSync(payload, destination)
    return destination
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
