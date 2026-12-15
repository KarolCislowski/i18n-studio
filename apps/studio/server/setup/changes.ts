import { recoveryStore, type Change } from './recovery'
import { randomUUID } from 'node:crypto'
import {
  lstatSync,
  openSync,
  closeSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { analyzeProject } from './analyze'
import { canApply, integrationPlan } from '../../src/features/setup-wizard/integrationPlan'

function validatedPolicy(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).length !== 3 ||
    !('strategy' in input) ||
    input.strategy !== 'browser' ||
    !('defaultLocale' in input) ||
    typeof input.defaultLocale !== 'string' ||
    !('locales' in input) ||
    !Array.isArray(input.locales)
  )
    throw Error('Invalid policy')
  const locales: string[] = input.locales
  if (
    !locales.length ||
    locales.length > 100 ||
    new Set(locales).size !== locales.length ||
    !locales.includes(input.defaultLocale) ||
    locales.some(
      (tag) =>
        typeof tag !== 'string' ||
        tag.length > 80 ||
        new Intl.Locale(tag).toString() !== tag ||
        /^(con|prn|aux|nul)$/i.test(tag),
    )
  )
    throw Error('Invalid languages')
  return { strategy: 'browser', locales, defaultLocale: input.defaultLocale } as const
}

function reverse(changes: Change[]) {
  return changes.map(({ path, from, to }) => ({ path, from: to, to: from })).reverse()
}

export class RecoveryConflict extends Error {
  constructor(readonly path: string) {
    super('File no longer matches the setup record')
  }
}

function matches(root: string, change: Change) {
  try {
    verify(root, change)
    return true
  } catch {
    return false
  }
}

function verify(root: string, change: Change) {
  const file = join(root, change.path)
  if (relative(root, file).startsWith('..')) throw Error('Invalid path')
  for (let dir = dirname(file); dir !== root; dir = dirname(dir)) {
    const info = lstatSync(dir, { throwIfNoEntry: false })
    if (info && !info.isDirectory()) throw Error('Unexpected parent')
  }
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (
    info &&
    (!info.isFile() ||
      info.nlink !== 1 ||
      change.from === undefined ||
      info.size !== Buffer.byteLength(change.from) ||
      !readFileSync(file).equals(Buffer.from(change.from)))
  )
    throw Error('File changed')
  if (!info && change.from !== undefined) throw Error('File removed')
  return info
}
function createFile(path: string, content: string, mode?: number) {
  const fd = openSync(path, 'wx', mode)
  try {
    try {
      writeFileSync(fd, content)
    } finally {
      closeSync(fd)
    }
  } catch (error) {
    unlinkSync(path)
    throw error
  }
}
function write(root: string, change: Change, created: string[]) {
  const info = verify(root, change)
  const path = join(root, change.path)
  if (change.to === undefined) return unlinkSync(path)
  if (!info) {
    const first = mkdirSync(dirname(path), { recursive: true })
    if (first) {
      for (let dir = dirname(path); ; dir = dirname(dir)) {
        created.unshift(dir)
        if (dir === first) break
      }
    }
    createFile(path, change.to)
    return
  }
  const temp = path + '.' + randomUUID()
  createFile(temp, change.to, info.mode)
  try {
    verify(root, change)
    renameSync(temp, path)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}
function cleanup(dirs: string[]) {
  for (const dir of [...dirs].reverse()) {
    try {
      rmdirSync(dir)
    } catch {
      /* Keep directories that now contain user files. */
    }
  }
}
function commit(root: string, changes: Change[]) {
  const done: Change[] = []
  const created: string[] = []
  for (const change of changes) verify(root, change)
  try {
    for (const change of changes) {
      write(root, change, created)
      done.push(change)
    }
    return created
  } catch (error) {
    for (const change of reverse(done)) write(root, change, [])
    cleanup(created)
    throw error
  }
}

export function setupChanges(directory: string, stateDirectory?: string) {
  const root = resolve(directory)
  const original = lstatSync(root)
  function checkRoot() {
    const current = lstatSync(root)
    if (!current.isDirectory() || original.ino !== current.ino || original.dev !== current.dev)
      throw Error('Project directory changed')
  }
  let reviewId = randomUUID()
  let report = analyzeProject(root)
  const store = recoveryStore(root, stateDirectory)
  function finish() {
    store.clear()
    report = analyzeProject(root)
    reviewId = randomUUID()
  }
  return {
    get report() {
      return report
    },
    get applied() {
      return !!store.current
    },
    get interrupted() {
      return !!store.current && store.current.phase !== 'applied'
    },
    get revision() {
      return store.current?.id ?? reviewId
    },
    get paths() {
      return store.current?.changes.map((change) => change.path) ?? []
    },
    refresh() {
      checkRoot()
      store.check()
      if (store.current) throw Error('Resolve previous changes before refreshing')
      report = analyzeProject(root)
      reviewId = randomUUID()
    },
    apply(input: unknown) {
      checkRoot()
      if (store.current || !isDeepStrictEqual(report, analyzeProject(root)))
        throw Error('Project changed')
      const { files } = integrationPlan(report, validatedPolicy(input))
      if (!canApply(report, files)) throw Error('Manual setup required')
      const changes = files.map((file) => ({
        path: file.path,
        from: file.before,
        to: file.content,
      }))
      for (const change of changes) verify(root, change)
      const shared = report.directories[0] === 'src/app' ? 'src/shared' : 'shared'
      const dirs = [shared, shared + '/i18n'].filter(
        (dir) => !lstatSync(join(root, dir), { throwIfNoEntry: false }),
      )
      store.begin(reverse(changes), dirs)
      commit(root, changes)
      store.phase('applied')
    },
    undo() {
      checkRoot()
      store.check()
      const record = store.current
      if (!record) throw Error('Nothing to undo')
      const pending = record.changes.filter((change) => {
        if (matches(root, change)) return true
        if (record.phase !== 'applied' && matches(root, { ...change, from: change.to }))
          return false
        throw new RecoveryConflict(change.path)
      })
      store.phase('undoing')
      commit(root, pending)
      cleanup(record.dirs.map((dir) => join(root, dir)))
      finish()
    },
    keep() {
      checkRoot()
      finish()
    },
  }
}
