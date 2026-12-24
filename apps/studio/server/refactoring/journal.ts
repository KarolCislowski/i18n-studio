import { createHash, randomUUID } from 'node:crypto'
import {
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { commit, matches, reverse } from '../setup/fileChanges'
import { ownerRunning } from '../setup/packageRecovery'
import type { Change } from '../setup/recovery'

type RecordData = { id: string; label: string; time: string; files: Change[] }
const invalid = 'Cannot verify the batch recovery file.'
const pending = 'An interrupted batch needs attention. Open File history.'
const busy = 'Another Studio session is updating files. Try again.'
function validateBatch(files: Change[]) {
  if (
    !Array.isArray(files) ||
    !files.length ||
    !files.every(
      (f) =>
        typeof f?.path === 'string' &&
        !/[\\:\0]/.test(f.path) &&
        f.path.split('/').every((part) => part && part !== '.' && part !== '..') &&
        (f.encoding === undefined
          ? (typeof f.from === 'string' && typeof f.to === 'string') ||
            (/(?:^|\/)media\/(?:(?:manifest|markets|fallbacks|selections|exclusions)\.json|(?:client|server|resolveMedia)\.ts)$/.test(
              f.path,
            ) &&
              ((typeof f.from === 'string' && f.to === undefined) ||
                (typeof f.to === 'string' && f.from === undefined)))
          : f.encoding === 'base64' &&
            f.path.startsWith('public/media/') &&
            ((typeof f.from === 'string' && f.to === undefined) ||
              (typeof f.to === 'string' && f.from === undefined))),
    ) ||
    new Set(files.map((f) => f.path)).size !== files.length
  )
    throw new CatalogError(invalid)
}

function conflict(path: string) {
  return new CatalogError(
    'File changed: ' + path + '. No files were overwritten. Review your edits before retrying.',
  )
}

// A dead writer leaves a lock. Claim its unique successor instead of deleting a
// lock another process may already have replaced.
function exclusive<T>(path: string, run: () => T): T {
  const chain = new Map<string, string>()
  let lock = path + '.lock'
  const id = randomUUID()
  const temp = path + '.' + id
  writeFileSync(temp, JSON.stringify({ id, pid: process.pid }), { flag: 'wx', mode: 0o600 })
  try {
    while (lstatSync(lock, { throwIfNoEntry: false })) {
      if (chain.has(lock) || !lstatSync(lock).isFile()) throw new CatalogError(busy)
      const owner = JSON.parse(readFileSync(lock, 'utf8'))
      if (
        !Number.isSafeInteger(owner.pid) ||
        owner.pid <= 0 ||
        ownerRunning(owner.pid) ||
        !/^[a-f0-9-]{36}$/.test(owner.id)
      )
        throw new CatalogError(busy)
      chain.set(lock, owner.id)
      lock = path + '.' + owner.id + '.lock'
    }
    try {
      linkSync(temp, lock)
    } catch {
      throw new CatalogError(busy)
    }
  } finally {
    unlinkSync(temp)
  }
  try {
    for (const [old, expected] of chain) {
      if (
        !lstatSync(old, { throwIfNoEntry: false })?.isFile() ||
        JSON.parse(readFileSync(old, 'utf8')).id !== expected
      )
        throw new CatalogError(busy)
    }
    try {
      return run()
    } finally {
      // Release the root first. No later writer can reuse these successor names.
      for (const old of chain.keys()) unlinkSync(old)
    }
  } finally {
    unlinkSync(lock)
  }
}

export function batchJournal(
  root: string,
  directory = join(homedir(), '.i18n-studio', 'batches'),
  options?: { validate: (files: Change[]) => void; retainLast: boolean },
) {
  const validate = options?.validate ?? validateBatch
  const { dev, ino } = lstatSync(root)
  const key = createHash('sha256')
    .update(JSON.stringify([root, dev, ino]))
    .digest('hex')
  const path = join(directory, key + '.batch.json')
  function checksum(data: RecordData) {
    return createHash('sha256').update(key).update(JSON.stringify(data)).digest('hex')
  }
  function check() {
    const current = lstatSync(root)
    if (!current.isDirectory() || current.dev !== dev || current.ino !== ino)
      throw new CatalogError('Project directory changed.')
    const info = lstatSync(directory, { throwIfNoEntry: false })
    if (
      info &&
      (!info.isDirectory() ||
        (process.getuid && (info.uid !== process.getuid() || (info.mode & 0o022) !== 0)))
    )
      throw new CatalogError(invalid)
  }
  const last = path + '.last'
  function readRecord(file: string): RecordData | undefined {
    check()
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat) return
    if (
      !stat.isFile() ||
      stat.nlink !== 1 ||
      (process.getuid && (stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0))
    )
      throw new CatalogError(invalid)
    let record: RecordData & { checksum: string }
    try {
      record = JSON.parse(readFileSync(file, 'utf8'))
    } catch {
      throw new CatalogError(invalid)
    }
    if (!record || typeof record.checksum !== 'string') throw new CatalogError(invalid)
    const { checksum: expected, ...data } = record
    if (checksum(data) !== expected) throw new CatalogError(invalid)
    if (
      typeof data?.id !== 'string' ||
      typeof data.label !== 'string' ||
      typeof data.time !== 'string'
    )
      throw new CatalogError(invalid)
    validate(data.files)
    return data
  }
  const read = () => readRecord(path)
  function run<T>(label: string, files: Change[], apply: () => T) {
    if (!files.length) return apply()
    validate(files)
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    check()
    return exclusive(path, () => {
      if (read()) throw new CatalogError(pending)
      for (const file of files) if (!matches(root, file)) throw conflict(file.path)
      const data = { id: randomUUID(), label, time: new Date().toISOString(), files }
      const temp = path + '.writing'
      if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp)
      try {
        writeFileSync(temp, JSON.stringify({ ...data, checksum: checksum(data) }), {
          flag: 'wx',
          mode: 0o600,
          flush: true,
        })
        renameSync(temp, path)
      } finally {
        if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp)
      }
      let result: T
      try {
        result = apply()
      } catch (error) {
        if (files.every((f) => matches(root, f))) unlinkSync(path)
        else throw new CatalogError(pending)
        throw error
      }
      if (options?.retainLast) renameSync(path, last)
      else unlinkSync(path)
      return result
    })
  }
  function resolve(id: string, keep: boolean) {
    check()
    exclusive(path, () => {
      const data = read()
      if (!data || data.id !== id) throw new CatalogError('Recovery changed. Reopen File history.')
      if (!keep) {
        const remaining = reverse(data.files).filter((f) => {
          if (matches(root, { ...f, from: f.to })) return false
          if (matches(root, f)) return true
          throw conflict(f.path)
        })
        commit(root, remaining)
      }
      unlinkSync(path)
    })
  }
  function ensureReady() {
    if (read()) throw new CatalogError(pending)
  }
  return { read, run, resolve, ensureReady, last: () => readRecord(last) }
}
