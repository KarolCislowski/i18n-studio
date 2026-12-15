import { npmIntlVersion } from './npm'
import { isDeepStrictEqual } from 'node:util'
import type { Change } from './recovery'

export type PackageRecovery = {
  version: 2
  id: string
  phase: 'installing' | 'interrupted'
  owner: number
  changes: Change[]
}

export function validatePackageUpdate(original: string, updated: string) {
  const pkg = JSON.parse(updated)
  const expected = JSON.parse(original)
  const version = pkg.dependencies?.['next-intl']
  if (
    typeof version !== 'string' ||
    (version !== '^4' && !/^[~^]?4\.\d+\.\d+$/.test(version)) ||
    expected.dependencies?.['next-intl'] !== undefined
  )
    throw Error('Unexpected next-intl version')
  expected.dependencies = { ...expected.dependencies, 'next-intl': version }
  if (!isDeepStrictEqual(pkg, expected)) throw Error('Unexpected manifest changes')
}

export function validatePackageRecord(record: PackageRecovery) {
  if (
    !['installing', 'interrupted'].includes(record.phase) ||
    !Number.isSafeInteger(record.owner) ||
    record.owner <= 0 ||
    !Array.isArray(record.changes) ||
    record.changes.length !== 2
  )
    throw Error('Invalid installation record')
  const [lock, manifest] = record.changes
  if (
    !lock ||
    typeof lock.from !== 'string' ||
    !lock.from ||
    (lock.to !== undefined && typeof lock.to !== 'string') ||
    manifest?.path !== 'package.json' ||
    typeof manifest.from !== 'string' ||
    typeof manifest.to !== 'string'
  )
    throw Error('Invalid installation files')
  const manager = JSON.parse(manifest.to).packageManager
  if (manager !== undefined && typeof manager !== 'string') throw Error('Invalid package manager')
  const expectedLock = new Map([
    ['pnpm', 'pnpm-lock.yaml'],
    ['yarn', 'yarn.lock'],
    ['npm', 'package-lock.json'],
  ]).get(manager === undefined ? 'npm' : manager.split('@')[0])
  if (!expectedLock || lock.path !== expectedLock) throw Error('Unexpected lockfile')
  if (expectedLock === 'package-lock.json') npmIntlVersion(lock.from, manifest.from)
  validatePackageUpdate(manifest.to, manifest.from)
}

export function ownerRunning(owner: number) {
  try {
    process.kill(owner, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code !== 'ESRCH'
  }
}
