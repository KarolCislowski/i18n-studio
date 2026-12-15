import { profileLookups } from './profileLookups'
import { profileAdapter } from '../../src/features/setup-wizard/profileAdapter'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { matches, projectFile } from './fileChanges'
import type { Change } from './recovery'

function readObject(path: string) {
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.size > 1024 * 1024) return
  const value: unknown = JSON.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path)),
  )
  if (value && typeof value === 'object' && !Array.isArray(value))
    return value as Record<string, unknown>
}

export function installedIntl(root: string, expectedVersion?: string) {
  try {
    const pkg = readObject(join(root, 'node_modules/next-intl/package.json'))
    return (
      pkg?.name === 'next-intl' &&
      (!expectedVersion || pkg.version === expectedVersion) &&
      typeof pkg.version === 'string' &&
      /^4\.\d+\.\d+$/.test(pkg.version)
    )
  } catch {
    return false
  }
}

function declaredIntl(root: string) {
  try {
    const dependencies = readObject(join(root, 'package.json'))?.dependencies
    if (!dependencies || typeof dependencies !== 'object' || !('next-intl' in dependencies))
      return false
    const version = dependencies['next-intl']
    return typeof version === 'string' && /^[~^]?4(?:\.\d+){0,2}$/.test(version)
  } catch {
    return false
  }
}

type FileStatus =
  | 'lookupMissing'
  | 'unconfigured'
  | 'matched'
  | 'edited'
  | 'changed'
  | 'missing'
  | 'invalid'
  | 'unverified'

function fileStatus(root: string, change: Change): FileStatus {
  if (matches(root, change)) {
    if (!change.path.endsWith('/getProfileLocale.ts')) return 'matched'
    if (change.from === profileAdapter()) return 'unconfigured'
    const app = change.path.startsWith('src/') ? 'src/app' : 'app'
    return profileLookups(root, app).some((item) => profileAdapter(item) === change.from)
      ? 'matched'
      : 'lookupMissing'
  }
  try {
    const file = projectFile(root, change.path)
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat) return 'missing'
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 1024 * 1024) return 'unverified'
    if (change.path.endsWith('.json')) {
      try {
        return readObject(file) ? 'edited' : 'invalid'
      } catch (error) {
        if (error instanceof SyntaxError) return 'invalid'
        return 'unverified'
      }
    }
    return 'changed'
  } catch {
    return 'unverified'
  }
}

export function verifyIntegration(root: string, changes: Change[]) {
  return {
    declared: declaredIntl(root),
    installed: installedIntl(root),
    files: changes.map((change) => ({ path: change.path, status: fileStatus(root, change) })),
  }
}
export type Verification = ReturnType<typeof verifyIntegration>
