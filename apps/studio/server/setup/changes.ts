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

type Change = { path: string; from: string | undefined; to: string | undefined }
function reverse(changes: Change[]) {
  return changes.map(({ path, from, to }) => ({ path, from: to, to: from })).reverse()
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

export function setupChanges(directory: string) {
  const root = resolve(directory)
  const original = lstatSync(root)
  function checkRoot() {
    const current = lstatSync(root)
    if (!current.isDirectory() || original.ino !== current.ino || original.dev !== current.dev)
      throw Error('Project directory changed')
  }
  const report = analyzeProject(root)
  let undo: { changes: Change[]; dirs: string[] } | undefined
  return {
    report,
    get applied() {
      return !!undo
    },
    apply(input: unknown) {
      checkRoot()
      if (undo || !isDeepStrictEqual(report, analyzeProject(root))) throw Error('Project changed')
      const { files } = integrationPlan(report, validatedPolicy(input))
      if (!canApply(report, files)) throw Error('Manual setup required')
      const changes = files.map((file) => ({
        path: file.path,
        from: file.before,
        to: file.content,
      }))
      const dirs = commit(root, changes)
      undo = { changes: reverse(changes), dirs }
    },
    undo() {
      checkRoot()
      if (!undo) throw Error('Nothing to undo')
      commit(root, undo.changes)
      cleanup(undo.dirs)
      undo = undefined
    },
  }
}
