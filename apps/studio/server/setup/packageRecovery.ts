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
    !(lock?.path === 'pnpm-lock.yaml' || lock?.path === 'yarn.lock') ||
    typeof lock.from !== 'string' ||
    !lock.from ||
    (lock.to !== undefined && typeof lock.to !== 'string') ||
    manifest?.path !== 'package.json' ||
    typeof manifest.from !== 'string' ||
    typeof manifest.to !== 'string'
  )
    throw Error('Invalid installation files')
  const manager = JSON.parse(manifest.to).packageManager
  const expectedLock =
    typeof manager === 'string' && manager.startsWith('yarn@') ? 'yarn.lock' : 'pnpm-lock.yaml'
  if (lock.path !== expectedLock) throw Error('Unexpected lockfile')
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
