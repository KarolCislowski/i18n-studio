import { CatalogError } from '@i18n-studio/adapter-json'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

function directories(root: string) {
  const path = join(root, '.i18n-studioignore')
  const result = new Set<string>()
  try {
    const info = lstatSync(path, { throwIfNoEntry: false })
    if (!info) return result
    if (!info.isFile() || info.nlink !== 1 || info.size > 65536) throw Error()
    const source = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path))
    for (const line of source.split(/\r?\n/)) {
      const entry = line.trim()
      if (!entry || entry.startsWith('#')) continue
      const folder = entry.replace(/\/$/, '')
      if (
        /[\\:*?\0]/.test(folder) ||
        folder.split('/').some((part) => !part || part === '.' || part === '..')
      )
        throw Error()
      result.add(folder)
    }
    return result
  } catch {
    throw new CatalogError(
      'Check .i18n-studioignore. Use a regular UTF-8 file up to 64 KiB with one project-relative directory per line and no wildcards.',
    )
  }
}

export function scanExclusions(root: string) {
  const ignored = directories(root)
  return {
    ignored,
    check() {
      if (!isDeepStrictEqual(ignored, directories(root)))
        throw new CatalogError('Directory exclusions changed. Scan again.')
    },
  }
}
