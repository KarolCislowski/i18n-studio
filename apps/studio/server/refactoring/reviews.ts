import { randomUUID } from 'node:crypto'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { batchJournal } from './journal'
import { matches, commit, reverse } from '../setup/fileChanges'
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

export function fileReviews(root: string, stateDirectory?: string) {
  const journal = batchJournal(root, stateDirectory)
  const undone = new Set<string>()
  let revision = randomUUID()
  function steps() {
    const keys = Array.from(history.batches.keys())
    return { undo: keys.findLast((k) => !undone.has(k)), redo: keys.find((k) => undone.has(k)) }
  }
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
      apply<T>(save: () => T) {
        const result = journal.run(label, files, save)
        pending.batches.delete(token)
        if (files.length) {
          for (const id of undone) history.batches.delete(id)
          undone.clear()
          history.add(randomUUID(), { ...batch, time: new Date().toISOString() })
          revision = randomUUID()
        }
        return result
      },
    }
  }
  async function query(input: unknown) {
    const { token, index, action } = (input ?? {}) as Record<string, unknown>
    const recovery = journal.read()
    if (action === 'status') return { interrupted: !!recovery }
    if (action === 'history') {
      if (recovery)
        return [
          {
            token: recovery.id,
            label: recovery.label,
            time: recovery.time,
            count: recovery.files.length,
            action: 'restore',
          },
        ]
      const { undo, redo } = steps()
      return Array.from(history.batches, ([token, { label, time, files }]) => ({
        token,
        label,
        time,
        count: files.length,
        revision,
        undone: undone.has(token),
        action: token === undo ? 'undo' : token === redo ? 'redo' : undefined,
      })).reverse()
    }
    if (typeof token !== 'string') throw new CatalogError('Missing file review.')
    const request = input as Record<string, unknown>
    if (action === 'restore' || action === 'keep') {
      if (!recovery || recovery.id !== token || (action === 'keep' && request.confirm !== true))
        throw new CatalogError('Review the interrupted batch first.')
      journal.resolve(token, action === 'keep')
      revision = randomUUID()
      return { changed: true }
    }
    const saved = history.batches.get(token)
    if (action === 'undo' || action === 'redo') {
      if (recovery || !saved || request.revision !== revision || steps()[action] !== token)
        throw new CatalogError('History changed. Reopen File history.')
      const files = action === 'undo' ? reverse(saved.files) : saved.files
      journal.run((action === 'undo' ? 'Undo ' : 'Redo ') + saved.label, files, () =>
        commit(root, files),
      )
      if (action === 'undo') undone.add(token)
      else undone.delete(token)
      revision = randomUUID()
      return { changed: true }
    }
    const proposal = pending.batches.get(token)
    const batch = recovery?.id === token ? recovery : (proposal ?? saved)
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
    ) {
      const file = batch.files[index]
      if (file.encoding !== 'base64') return file
      const summary = (data?: string) =>
        data === undefined
          ? undefined
          : 'Binary media · ' + Buffer.byteLength(data, 'base64') + ' bytes'
      return { path: file.path, from: summary(file.from), to: summary(file.to) }
    }
    throw new CatalogError('Invalid file review.')
  }
  return { stage, query, ensureReady: journal.ensureReady }
}
