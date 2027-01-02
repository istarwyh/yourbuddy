/** Check the actual staged Host definitions before signing the application. */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { skillFiles } from './skill.mjs'

/** Compare the Desktop calls and task references with the actions available in a full-access profile. */
export function verifyReferences(methods, client, ids, pages) {
  const names = new Set(ids)
  for (const [, method] of client.matchAll(/\binvocation\("([A-Za-z0-9_]+)",/gu)) {
    const matches = methods.filter(item => item.method === method)
    if (matches.length !== 1) throw new Error('Missing or ambiguous Desktop method ' + method)
    const [item] = matches
    if (item.internal || item.mode === 'stream') continue
    if (!names.has(item.product?.id)) throw new Error('Missing public Desktop action ' + method)
  }
  for (const [path, page] of pages) {
    for (const [, invocation] of page.matchAll(/\by8 ((?:[a-z][a-z0-9-]* ){1,}[a-z][a-z0-9-]*) --/gu)) {
      const id = invocation.replaceAll(' ', '.')
      if (!names.has(id)) throw new Error('Unavailable operation ' + id + ' in ' + path)
    }
  }
}

/** Project staged definitions for acceptance checks. The Host never loads this output. */
export async function verifyProduct(root) {
  const load = name => import(pathToFileURL(join(root, 'node_modules', name)))
  const { verifyOperations } = await load('dsh-yourbuddy-workbench-client/index.js')
  const { TYPERT } = await load('dsh-oil-creator/lib/typert.host.js')
  const { registerCreatorTools } = await load('dsh-oil-creator/lib/index.js')
  const tools = []
  registerCreatorTools({ tools: { register: definition => tools.push(definition) } }, {})
  const ids = verifyOperations(TYPERT.invocations, tools)
  const client = readFileSync(join(root, 'node_modules/dsh-oil-creator/lib/client.js'), 'utf8')
  verifyReferences(TYPERT.invocations, client, ids, skillFiles())
  return ids
}
