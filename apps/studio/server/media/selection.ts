import { lstatSync, readFileSync } from 'node:fs'
import { CatalogError } from '@i18n-studio/adapter-json'
import { record } from '../../src/shared/metadata'
import { projectFile } from '../setup/fileChanges'
import { existing } from './storage'
import type { Asset } from './inventory'
export function formatted(value: unknown) {
  return JSON.stringify(value, null, 2) + '\n'
}
export function read(root: string, path: string) {
  if (!lstatSync(projectFile(root, path), { throwIfNoEntry: false })) return
  return readFileSync(existing(root, path), 'utf8')
}
export function selections(text: string | undefined): Record<string, Asset['uses']> {
  if (text === undefined) return {}
  try {
    const data: unknown = JSON.parse(text)
    if (
      record(data) &&
      Object.values(data).every(
        (uses) =>
          Array.isArray(uses) &&
          uses.length > 0 &&
          uses.every(
            (use) =>
              record(use) &&
              typeof use.path === 'string' &&
              typeof use.component === 'string' &&
              typeof use.attribute === 'string' &&
              Number.isSafeInteger(use.line) &&
              Number.isSafeInteger(use.offset) &&
              typeof use.revision === 'string' &&
              /^[a-f0-9]{64}$/.test(use.revision),
          ),
      ) &&
      formatted(data) === text
    )
      return data as Record<string, Asset['uses']>
  } catch {
    /* Keep custom files untouched. */
  }
  throw new CatalogError('Review the existing media/selections.json before importing.')
}
