import { parse } from '@formatjs/icu-messageformat-parser'
import { lstatSync, readdirSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { projectFile } from './fileChanges'
import { validatedPolicy } from './policy'

export type CatalogSelection = { directory: string; locales: string[] }
export const catalogLocations = [
  'messages',
  'locales',
  'translations',
  'i18n',
  'i18n/messages',
  'i18n/locales',
  'shared/i18n',
]
  .flatMap((dir) => [dir, 'src/' + dir])
  .concat('public/locales')

function inventory(root: string, directory: string) {
  const path = projectFile(root, directory)
  if (!lstatSync(path, { throwIfNoEntry: false })?.isDirectory()) return
  const locales = readdirSync(path)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -5))
    .sort()
  if (!locales.length) return
  validatedPolicy({ strategy: 'browser', locales, defaultLocale: locales[0] })
  let bytes = 0
  for (const locale of locales) {
    if (!/^[a-z]{2,3}(?:-|$)/.test(locale)) throw Error('Expected a language file')
    const file = projectFile(root, directory + '/' + locale + '.json')
    const stat = lstatSync(file)
    bytes += stat.size
    if (!stat.isFile() || stat.nlink !== 1 || bytes > 16 * 1024 * 1024)
      throw Error('Unsupported catalog')
  }
  return { directory, locales }
}

export function existingCatalogs(root: string) {
  const catalogs: CatalogSelection[] = []
  const skipped: string[] = []
  for (const dir of catalogLocations) {
    try {
      const selection = inventory(root, dir)
      if (!selection) continue
      const storage = jsonCatalogs(projectFile(root, dir), selection.locales)
      for (const row of storage.list()) for (const text of Object.values(row.values)) parse(text)
      catalogs.push(selection)
    } catch {
      skipped.push(dir)
    }
  }
  return { catalogs, skipped }
}

export function currentSelection(root: string, selection: CatalogSelection) {
  try {
    return (
      catalogLocations.includes(selection.directory) &&
      isDeepStrictEqual(inventory(root, selection.directory), selection)
    )
  } catch {
    return false
  }
}
