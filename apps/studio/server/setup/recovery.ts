import { isSimpleLayout, isEmptyConfig } from './templates'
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
import { join } from 'node:path'
import { homedir } from 'node:os'

export type Change = { path: string; from: string | undefined; to: string | undefined }
type Recovery = {
  version: 1
  id: string
  phase: 'applying' | 'applied' | 'undoing'
  changes: Change[]
  dirs: string[]
}

function validChange(change: Change) {
  if (typeof change?.path !== 'string' || typeof change.from !== 'string') return false
  if (change.path === 'next.config.ts')
    return change.to === undefined || (typeof change.to === 'string' && isEmptyConfig(change.to))
  if (/^(?:src\/)?app\/layout\.tsx$/.test(change.path))
    return typeof change.to === 'string' && isSimpleLayout(change.to)
  return (
    change.to === undefined &&
    /^(?:src\/)?shared\/i18n\/(?:request\.ts|resolveLanguage\.ts|[a-zA-Z0-9-]+\.json)$/.test(
      change.path,
    )
  )
}

export function recoveryStore(
  root: string,
  directory = join(homedir(), '.i18n-studio', 'recovery'),
) {
  const { dev, ino } = lstatSync(root)
  const key = createHash('sha256')
    .update(JSON.stringify([root, dev, ino]))
    .digest('hex')
  const path = join(directory, key + '.json')
  function read(): Recovery | undefined {
    const info = lstatSync(path, { throwIfNoEntry: false })
    if (!info) return
    if (!info.isFile() || info.size > 1024 * 1024) throw Error('Invalid recovery file')
    const record: Recovery = JSON.parse(readFileSync(path, 'utf8'))
    if (
      record.version !== 1 ||
      typeof record.id !== 'string' ||
      !['applying', 'applied', 'undoing'].includes(record.phase) ||
      !Array.isArray(record.changes) ||
      !record.changes.length ||
      !record.changes.every(validChange) ||
      !Array.isArray(record.dirs) ||
      !record.dirs.every(
        (dir) => typeof dir === 'string' && /^(?:src\/)?shared(?:\/i18n)?$/.test(dir),
      )
    )
      throw Error('Invalid recovery data')
    return record
  }
  function save(record: Recovery, initial = false) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    if (!lstatSync(directory).isDirectory()) throw Error('Invalid recovery directory')
    const temp = path + '.' + randomUUID()
    writeFileSync(temp, JSON.stringify(record), { flag: 'wx', flush: true, mode: 0o600 })
    try {
      if (initial) linkSync(temp, path)
      else renameSync(temp, path)
    } finally {
      if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp)
    }
    return record
  }
  let current = read()
  function check() {
    if (JSON.stringify(read()) !== JSON.stringify(current))
      throw Error('Recovery record changed. Restart the wizard.')
  }
  return {
    get current() {
      return current
    },
    check,
    begin(changes: Change[], dirs: string[]) {
      check()
      if (current) throw Error('Previous setup found')
      current = save({ version: 1, id: randomUUID(), phase: 'applying', changes, dirs }, true)
    },
    phase(phase: Recovery['phase']) {
      check()
      if (!current) throw Error('No recovery record')
      current = save({ ...current, phase })
    },
    clear() {
      check()
      if (!current) throw Error('No recovery record')
      unlinkSync(path)
      current = undefined
    },
  }
}
