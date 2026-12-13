/** Build the shared YourBuddy settings and brand components for Electron. */
import { createRequire } from 'node:module'
import { join } from 'node:path'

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
    outfile: join(directory, 'index.js'),
    platform: 'node',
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
