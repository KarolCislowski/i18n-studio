import { CatalogError } from '@i18n-studio/adapter-json'
import { formatted } from './selection'
function invalid(): never {
  throw new CatalogError('Check media/exclusions.json and scan again.')
}
export function exclusions(text: string | undefined): string[] {
  if (text === undefined) return []
  try {
    const entries: unknown = JSON.parse(text)
    if (
      Array.isArray(entries) &&
      entries.every((value) => typeof value === 'string') &&
      new Set(entries).size === entries.length &&
      formatted(entries) === text
    )
      return entries
  } catch {
    /* Keep custom metadata intact. */
  }
  invalid()
}
export function updateExclusions(
  text: string | undefined,
  exclude: unknown,
  restore: unknown,
  available: Set<string>,
) {
  const next = new Set(exclusions(text))
  if (!Array.isArray(exclude) || !Array.isArray(restore) || exclude.length + restore.length > 100)
    invalid()
  for (const source of restore) if (!next.delete(source)) invalid()
  for (const source of exclude) {
    if (!available.has(source) || next.has(source)) invalid()
    next.add(source)
  }
  return exclude.length || restore.length ? formatted([...next].sort()) : text
}
