/** Prepare the bundled diagnostics, Agent Browser and Harbor for the Desktop Host. */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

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
  for (const name of ['ego-browser', 'context', 'context-doctor', 'harbor-evolution']) {
    cpSync(join(source, name), join(staging, name), { recursive: true })
  }
  const primitives = '@deepseek-ai/dsh-client-ui-primitives'
  configure(context, version, ['react', 'react-dom', 'react/jsx-runtime', `${primitives}/client`], manifest => {
    manifest.dsh.client.inject.push(primitives)
  })
  edit(join(context, 'lib/client.js'), [[`"${primitives}"`, `"${primitives}/client"`]])
  configure(doctor, version, ['react', 'react/jsx-runtime', store], manifest => {
    manifest.dsh.client.inject = manifest.dsh.client.inject.filter(name => name !== store)
  })
  configure(browser, version, ['react', store], manifest => {
    delete manifest.peerDependencies[store]
    delete manifest.peerDependenciesMeta[store]
    delete manifest.dependencies.schemastery
    delete manifest.peerDependencies.schemastery
    delete manifest.peerDependenciesMeta.schemastery
    manifest.dependencies['@deepseek-ai/schemastery'] = '3.20.1'
    manifest.dsh.client.inject = [
      '@deepseek-ai/dsh-client-locale', '@deepseek-ai/dsh-client-connection',
      '@deepseek-ai/dsh-client-ui-plugin-manager', '@deepseek-ai/dsh-client-ui-settings',
    ]
  })
  cpSync(join(import.meta.dirname, 'ego-lite'), join(browser, 'bin/yourbuddy'), { recursive: true })
  const runtimeHints = [
    ['Node-executable script (.mjs/.js); NOT the official ego-browser.exe. Empty = bundled runtime.',
      'Leave blank to prefer Ego Lite. A custom Node script overrides automatic selection.'],
    ['Node 可执行脚本（.mjs/.js），不是官方 ego-browser.exe；留空使用内置运行时。',
      '留空优先使用 Ego Lite。可指定自定义 Node 脚本来替代自动选择。'],
    ['Path to Chrome, Chromium or Edge. Empty means auto-detect.', 'Set a browser path to use Chrome or Chromium after restarting YourBuddy.'],
    ['Chrome、Chromium 或 Edge 路径；留空自动检测。', '指定浏览器路径后，重启 YourBuddy 即可使用 Chrome 或 Chromium。'],
  ]
  edit(join(browser, 'dsh-plugin.json'), runtimeHints)
  edit(join(browser, 'lib/client.js'), [
    [/relayDisabledTitle: "Live frame relay is disabled"/g, 'relayDisabledTitle: "Browser preview is off"'],
    [/relayDisabledTitle: "画面回传已禁用"/g, 'relayDisabledTitle: "浏览器预览已关闭"'],
    [/relayDisabledBody: "Turn off .+"/g, 'relayDisabledBody: "Follow tasks in the Ego Lite window. For Chrome, enable live frame relay in Agent Browser settings."'],
    [/relayDisabledBody: "在「设置.+"/g, 'relayDisabledBody: "请在 Ego Lite 窗口中查看操作。使用 Chrome 时，可在 Agent 浏览器设置中开启画面回传。"'],
    ['Path to the Chrome/Chromium/Edge binary. Empty = auto-detect.', runtimeHints[2][1]],
    ['Chrome/Chromium/Edge 可执行文件路径。留空 = 自动检测。', runtimeHints[3][1]],
    // A visible preview must reconnect if first-use setup selected Chrome.
    ['controller.setVisible(visible && !document.hidden);', [
      'controller.setVisible(visible && !document.hidden);',
      'if (!visible) return;',
      'const stop = new AbortController();',
      'let timer;',
      'async function syncRelay() {',
      '  try {',
      '    const response = await fetch(SPACES_ROUTE, { cache: "no-store", signal: stop.signal });',
      '    const data = await response.json();',
      '    if (stop.signal.aborted || !response.ok) return;',
      '    frameRelaySet(data.frameRelay === false);',
      '    if (data.browserPending) timer = setTimeout(syncRelay, 3000);',
      '  } catch (error) { if (!stop.signal.aborted) console.warn("Agent Browser status unavailable", error); }',
      '}',
      'void syncRelay();',
      'return () => { stop.abort(); clearTimeout(timer); };',
    ].join('\n')],
  ])
  // Electron launches the worker and CLI from disk. Chrome also needs an unpacked extension directory.
  edit(join(browser, 'lib/index.js'), [
    ...runtimeHints,
    ['import { defineTool }', 'import { desktopBrowser } from "../bin/yourbuddy/runtime.mjs";\nimport { defineTool }'],
    ['const cfg = {\n\t\tegoBin:', 'const cfg = desktopBrowser({\n\t\tegoBin:'],
    ['};\n\tconst browserState = new BrowserStateStore();', '}, normalizeVolatile(config), ctx, DEFAULT_EGO_BIN);\n\tconst browserState = new BrowserStateStore();'],
    ['let result = await withWarmupRetry(() => runEgoScript', [
      'await cfg.selectBrowser?.(exec?.signal);',
      'if (cfg.nativeWindow) return await runEgoScript(ctx.subprocess, buildScript(), exec, cfg, graceOverrideMs);',
      'let result = await withWarmupRetry(() => runEgoScript',
    ].join('\n')],
    ['async function openAgentWindow(ctx, cfg) {', 'async function openAgentWindow(ctx, cfg) {\n\tawait cfg.selectBrowser?.();'],
    ['return async function ensureWorker() {', 'return async function ensureWorker() {\n\t\tif (cfg.nativeWindow) return null;'],
    ['spaces: [],\n\t\t\t\ttoolCallCount\n', 'spaces: [],\n\t\t\t\tbrowserPending: cfg.browserPending,\n\t\t\t\ttoolCallCount\n'],
    ['ctx.effect?.(() => {\n\t\ttry {\n\t\t\tctx.subprocess.spawn({',
      'ctx.effect?.(() => {\n\t\tif (cfg.nativeWindow) return;\n\t\ttry {\n\t\t\tctx.subprocess.spawn({'],
    ['stopCastWorker();', 'if (!cfg.nativeWindow) stopCastWorker();'],
    // The Chrome cookie importer and flush endpoints target the separate worker and profile.
    [/observeEgoTool\(cfg, "ego_(?:login_import|auth_flush)", args, async \(\) => \{/g,
      '$&\n\t\t\tif (cfg.nativeWindow) return { ok: false, error: "Manage sign-ins in the Ego Lite window." };'],
    [/(path: (?:EGO_LOGIN_IMPORT_ROUTE|"\/api\/ego\/login-extension\/(?:pair-code|import)"),\s+handler: async [^{}]+\{)/g,
      '$1\n\t\t\tif (cfg.nativeWindow) return refuseFrameRelay(resRaw);'],
    ['fileURLToPath(new URL("../extension"', 'executablePath(new URL("../extension"'],
    // A new task space can start with no active tab.
    ['const __tabs = await browser.listTabs()\\nconst __want =',
      'const __tabs = await browser.listTabs()\\nif (!__tabs.length) await browser.switchTab((await globalThis.ego.createTab("about:blank")).targetId)\\nconst __want ='],
    ['fileURLToPath(new URL("../bin/', 'executablePath(new URL("../bin/'],
    ['fileURLToPath(new URL("../runtime/', 'executablePath(new URL("../runtime/'],
    ['const WORKER_BIN =', 'function executablePath(url) { return fileURLToPath(url).replace("/app.asar/", "/app.asar.unpacked/") }\nconst WORKER_BIN ='],
  ])
  configure(harbor, version, ['react'], manifest => {
    manifest.dependencies['@deepseek-ai/schemastery'] = '3.20.1'
  })
  edit(join(harbor, 'index.js'), [
    ["const candidate = path.join(checkoutPythonPackage, '.venv', 'bin', name)",
      "const candidate = path.resolve(packageDir, '../../../../yourbuddy-harbor/venv/bin', name)"],
  ])
  return [context, doctor, browser, harbor]
}

/**
 * Install the matching Harbor adapter into the relocatable offline Python environment.
 * @param {string} root - Persistent build target directory, separate from application data.
 * @returns {string} Directory copied to the app's Resources alongside app.asar.
 */
export function prepareHarborRuntime(root) {
  const archive = 'yourbuddy-harbor-152fd4af53c02fc5ada1469f842ae1600976038ac48afb91844eb2a6062aa469-darwin-arm64.tar.zst'
  const { version } = JSON.parse(readFileSync(join(source, 'harbor-evolution/package.json'), 'utf8'))
  const destination = join(root, archive.replace('.tar.zst', `-${version}`))
  if (existsSync(join(destination, 'venv/bin/harbor-dsh'))) return destination
  const scratch = mkdtempSync(join(root, 'harbor-'))
  try {
    const url = `https://github.com/istarwyh/yourbuddy/releases/download/yourbuddy-v0.4.19/${archive}`
    const payload = join(scratch, 'runtime')
    mkdirSync(payload)
    execFileSync('curl', ['--fail', '--location', '--retry', '3', '--silent', '--show-error', url, '-o', join(scratch, archive)])
    execFileSync('tar', ['-xf', join(scratch, archive), '-C', payload])
    const manifestFile = join(payload, 'manifest.json')
    const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'))
    const launcher = join(payload, manifest.harborDshBin)
    // pip writes an absolute interpreter path. The offline launcher resolves Python inside the packaged app.
    const relocatable = readFileSync(launcher)
    const adapter = `harbor-dsh-evolution==${version}`
    execFileSync(join(payload, 'venv/bin/python'), [
      '-B', '-m', 'pip', '--isolated', 'install', '--disable-pip-version-check',
      '--no-input', '--no-cache-dir', '--no-compile', '--no-deps', '--only-binary=:all:', adapter,
    ], {
      env: { ...process.env, PYTHONHOME: join(payload, manifest.pythonDirectory) },
      stdio: 'inherit',
    })
    writeFileSync(launcher, relocatable)
    manifest.runtimeId = createHash('sha256').update(manifest.runtimeId).update(adapter).digest('hex')
    manifest.integrationVersion = version
    manifest.integrationSource = 'pypi'
    writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`)
    renameSync(payload, destination)
    return destination
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}
