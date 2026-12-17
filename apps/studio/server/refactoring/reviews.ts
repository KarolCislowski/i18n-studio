import { randomUUID } from 'node:crypto'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { matches } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'

type Batch = { label: string; time: string; files: Change[]; size: number }
export type Reviews = ReturnType<typeof fileReviews>

function recent() {
  const batches = new Map<string, Batch>()
  function add(token: string, batch: Batch) {
    batches.delete(token)
    batches.set(token, batch)
    let size = Array.from(batches.values()).reduce((sum, b) => sum + b.size, 0)
    for (const [key, item] of batches) {
      if (batches.size === 1 || (batches.size <= 20 && size <= 32 * 1024 * 1024)) break
      batches.delete(key)
      size -= item.size
    }
  }
  return { add, batches }
}

export function fileReviews(root: string) {
  const pending = recent()
  const history = recent()
  function stage(
    token: string,
    label: string,
    changes: Change[],
    catalogs: { file: string; from: string; to: string }[] = [],
  ) {
    const files = [
      ...changes,
      ...catalogs.map(({ file, from, to }) => ({
        path: relative(root, file).split(sep).join('/'),
        from,
        to,
      })),
    ].filter((f) => f.from !== f.to)
    const size = files.reduce(
      (sum, f) => sum + Buffer.byteLength(f.from ?? '') + Buffer.byteLength(f.to ?? ''),
      0,
    )
    const batch = { label, files, size, time: '' }
    pending.add(token, batch)
    return {
      record() {
        pending.batches.delete(token)
        if (files.length) history.add(randomUUID(), { ...batch, time: new Date().toISOString() })
      },
    }
  }
  async function query(input: unknown) {
    const { token, index, action } = (input ?? {}) as Record<string, unknown>
    if (action === 'history')
      return Array.from(history.batches, ([token, { label, time, files }]) => ({
        token,
        label,
        time,
        count: files.length,
      })).reverse()
    if (typeof token !== 'string') throw new CatalogError('Missing file review.')
    const proposal = pending.batches.get(token)
    const batch = proposal ?? history.batches.get(token)
    if (!batch) throw new CatalogError('Review expired. Preview the changes again.')
    if (action === 'check' && proposal) {
      const { check } = await import('./check')
      if (!batch.files.every((file) => matches(root, file)))
        throw new CatalogError('Files changed. Review again.')
      return check(root, batch.files)
    }
    if (action === 'paths') return batch.files.map((f) => f.path)
    if (
      action === undefined &&
      typeof index === 'number' &&
      Number.isInteger(index) &&
      batch.files[index]
    )
      return batch.files[index]
    throw new CatalogError('Invalid file review.')
  }
  return { stage, query }
}
