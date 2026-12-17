import { CatalogError } from '@i18n-studio/adapter-json'
import { record } from '../../src/shared/metadata'
import type { UsageReport } from './report'

export type SplitSelection = { revision: string; indices: number[] }

export function resolveSplit(row: UsageReport['keys'][number], selection: unknown) {
  if (!record(selection) || selection.revision !== row.revision)
    throw new CatalogError('The key or its usages changed. Scan again.')
  const { indices } = selection
  if (
    !Array.isArray(indices) ||
    !indices.length ||
    indices.length >= row.uses.length ||
    indices.some(
      (index) => !Number.isSafeInteger(index) || index < 0 || index >= row.uses.length,
    ) ||
    new Set(indices).size !== indices.length
  )
    throw new CatalogError('Select some usages and leave at least one on the original key.')
  const selected = new Set(indices)
  return row.uses.filter((_, index) => selected.has(index))
}
