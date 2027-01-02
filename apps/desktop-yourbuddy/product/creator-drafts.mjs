/** Keep each platform's review draft tied to the cover bytes it received. */
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'

const digest = data => createHash('sha256').update(data).digest('hex')

/**
 * Freeze shared covers before the first upload. An artist may overwrite the same Library file later.
 * @param {object} input - Current Library content package and its fingerprint.
 * @param {Function} save - Atomic, immutable writer for this item's private package directory.
 * @returns {Promise<object>} Package path and key for the next resume or single-platform replacement.
 */
export async function draftPackage({ payload, root, itemKey, inputKey, previous, target }, save) {
  const file = key => join(root, itemKey + '-' + key + '.json')
  const priorKey = previous?.packageKey ?? previous?.inputFingerprint
  if (previous && !target && inputKey === previous.inputFingerprint) {
    return { packagePath: file(priorKey), packageKey: priorKey }
  }
  const cover = payload.cover
  if (cover.uploadCustomCover) {
    const paths = {}
    for (const [name, path] of Object.entries(cover)) {
      if (!name.endsWith('Path')) continue
      const bytes = await readFile(path)
      paths[name] = join(root, digest(bytes) + extname(path))
      await save(paths[name], bytes)
    }
    if (target) {
      const original = JSON.parse(await readFile(file(priorKey), 'utf8')).cover
      payload.cover = { ...original, uploadCustomCover: true, platforms: { ...original.platforms, [target]: paths } }
    } else {
      payload.cover = { uploadCustomCover: true, ...paths }
    }
  }
  const body = JSON.stringify(payload, null, 2) + '\n'
  const packageKey = digest(inputKey + body)
  const packagePath = file(packageKey)
  await save(packagePath, body)
  return { packagePath, packageKey }
}
