/** Build the shared YourBuddy settings and brand components for Electron. */
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

// These dependencies are distributed inside the Host bundle.
function publisherLicenses() {
  const require = createRequire(import.meta.url)
  const parse = require.resolve('parse5')
  const files = {
    'wechat-publisher': join(import.meta.dirname, '../../desktop-tauri/product/oil-creator/skills/wechat-publisher'),
    parse5: dirname(dirname(parse)),
    entities: dirname(dirname(createRequire(parse).resolve('entities'))),
    zod: dirname(require.resolve('zod')),
  }
  return Object.entries(files).map(([name, root]) =>
    '/*! ' + name + '\n' + readFileSync(join(root, 'LICENSE'), 'utf8') + ' */').join('\n')
}

/**
 * Build both plugin entries with the pinned checkout's TypeScript bundler.
 * @param {string} directory - Output package containing the client declaration.
 * @param {string} upstream - Pinned DSH checkout with its workspace dependencies installed.
 */
export async function buildWorkbench(directory, upstream) {
  const require = createRequire(join(upstream, 'package.json'))
  const { build } = createRequire(require.resolve('tsx'))('esbuild')
  await build({
    tsconfigRaw: {},
    bundle: true,
    entryPoints: [join(import.meta.dirname, 'workbench.host.js')],
    plugins: [{
      name: 'product-domains',
      setup(builder) {
        builder.onResolve({ filter: /^yourbuddy:domains$/ }, () => ({ path: 'domains', namespace: 'product' }))
        builder.onLoad({ filter: /.*/, namespace: 'product' }, () => {
          const files = globSync('cli/*/service.js', { cwd: import.meta.dirname }).sort()
          const imports = files.map((path, i) => 'import * as domain' + i + ' from ' + JSON.stringify('./' + path))
          return {
            resolveDir: import.meta.dirname,
            contents: [...imports, 'export default [' + files.map((_, i) => 'domain' + i).join(',') + ']'].join('\n'),
          }
        })
      },
    }],
    outfile: join(directory, 'index.js'),
    platform: 'node',
    footer: { js: publisherLicenses() },
    define: { 'import.meta.main': 'false' },
    format: 'esm',
    target: 'node24',
    external: ['@deepseek-ai/*'],
  })
  await build({
    tsconfigRaw: {},
    bundle: true,
    entryPoints: [join(import.meta.dirname, 'workbench.client.js')],
    outfile: join(directory, 'client.js'),
    platform: 'browser',
    format: 'cjs',
    target: 'es2022',
    loader: { '.svg': 'dataurl', '.js': 'jsx' },
    jsx: 'automatic',
    plugins: [{
      name: 'electron-personal-workbench',
      setup(builder) {
        builder.onResolve({ filter: /^\.\/desktop-(environment|network-proxy|lifecycle)\.ts$/ }, () => ({
          path: join(import.meta.dirname, 'workbench-native.js'),
        }))
      },
    }],
    external: ['react', 'react/*'],
    banner: {
      js: `window.__ModuleLoader__.load({
        id: 'dsh-yourbuddy-workbench-client',
        factory(require) {
          const module = { exports: {} }`,
    },
    footer: { js: 'return module.exports } })' },
  })
}
