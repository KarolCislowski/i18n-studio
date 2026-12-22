import { sourceTarget } from '../workspaces'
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
import { dirname, join, relative, posix } from 'node:path'
import type { Change } from './recovery'
export function reverse(changes: Change[]) {
  return changes.map((file) => ({ ...file, from: file.to, to: file.from })).reverse()
}

export class RecoveryConflict extends Error {
  constructor(readonly path: string) {
    super('File no longer matches the setup record')
  }
}

export function matches(root: string, change: Change) {
  try {
    verify(root, change)
    return true
  } catch {
    return false
  }
}

export function projectFile(project: string, name: string) {
  const { root, path } = sourceTarget(project, name)
  const file = join(root, path)
  if (relative(root, file).startsWith('..')) throw Error('Invalid path')
  for (let dir = dirname(file); dir !== root; dir = dirname(dir)) {
    const info = lstatSync(dir, { throwIfNoEntry: false })
    if (info && !info.isDirectory()) throw Error('Unexpected parent')
  }
  return file
}
export function verify(root: string, change: Change) {
  const file = projectFile(root, change.path)
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (
    info &&
    (!info.isFile() ||
      info.nlink !== 1 ||
      change.from === undefined ||
      info.size !== Buffer.byteLength(change.from, change.encoding) ||
      !readFileSync(file).equals(Buffer.from(change.from, change.encoding)))
  )
    throw Error('File changed')
  if (!info && change.from !== undefined) throw Error('File removed')
  return info
}
function createFile(path: string, content: Buffer, mode?: number) {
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
  const path = projectFile(root, change.path)
  if (change.to === undefined) return unlinkSync(path)
  const bytes = Buffer.from(change.to, change.encoding)
  if (!info) {
    const first = mkdirSync(dirname(path), { recursive: true })
    if (first) {
      for (let dir = dirname(path); ; dir = dirname(dir)) {
        created.unshift(dir)
        if (dir === first) break
      }
    }
    createFile(path, bytes)
    return
  }
  const temp = path + '.' + randomUUID()
  createFile(temp, bytes, info.mode)
  try {
    verify(root, change)
    renameSync(temp, path)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}
export function cleanup(dirs: string[]) {
  for (const dir of [...dirs].reverse()) {
    try {
      rmdirSync(dir)
    } catch {
      /* Keep directories that now contain user files. */
    }
  }
}
export function commit(root: string, changes: Change[]) {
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

export function verifyDestinations(root: string, changes: Change[]) {
  const dirs = new Set<string>()
  for (const change of changes) {
    verify(root, change)
    for (let dir = posix.dirname(change.path); dir !== '.'; dir = posix.dirname(dir)) {
      if (!lstatSync(join(root, dir), { throwIfNoEntry: false })) dirs.add(dir)
    }
  }
  return [...dirs].sort()
}
