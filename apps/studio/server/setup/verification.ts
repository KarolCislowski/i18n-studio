import { declaredNative, nativePackages } from './nativeRuntime'
import { manualIntegration } from './manualIntegration'
import { profileFunctions } from './profileFunctions'
import {
  profileAdapter,
  profileWriterAdapter,
} from '../../src/features/setup-wizard/profileAdapter'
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

export function installedIntl(root: string, expectedVersion?: string, runtime = 'next-intl') {
  try {
    const pkg = readObject(join(root, 'node_modules/' + runtime + '/package.json'))
    return (
      pkg?.name === runtime &&
      (!expectedVersion || pkg.version === expectedVersion) &&
      typeof pkg.version === 'string' &&
      /^4\.\d+\.\d+$/.test(pkg.version)
    )
  } catch {
    return false
  }
}

function nativeCheck(root: string, installed: boolean) {
  try {
    if (!installed) return declaredNative(readObject(join(root, 'package.json'))?.dependencies)
    return Object.entries(nativePackages).every(([name, major]) => {
      const pkg = readObject(join(root, 'node_modules', name, 'package.json'))
      return (
        pkg?.name === name &&
        typeof pkg.version === 'string' &&
        pkg.version.startsWith(major + '.') &&
        /^\d+\.\d+\.\d+$/.test(pkg.version)
      )
    })
  } catch {
    return false
  }
}

function declaredIntl(root: string, runtime: string) {
  try {
    const dependencies = readObject(join(root, 'package.json'))?.dependencies
    if (!dependencies || typeof dependencies !== 'object' || !(runtime in dependencies))
      return false
    const version = Reflect.get(dependencies, runtime)
    return typeof version === 'string' && /^[~^]?4(?:\.\d+){0,2}$/.test(version)
  } catch {
    return false
  }
}

type FileStatus =
  | 'lookupMissing'
  | 'writerMissing'
  | 'unconfigured'
  | 'matched'
  | 'edited'
  | 'changed'
  | 'missing'
  | 'invalid'
  | 'unverified'

function fileStatus(
  root: string,
  change: Change,
  bindings: ReturnType<typeof profileFunctions>,
  locales: string[],
): FileStatus {
  if (matches(root, change)) {
    if (change.path.endsWith('/saveProfileLocale.ts'))
      return bindings.profileWriters.some(
        (item) => profileWriterAdapter(item, locales) === change.from,
      )
        ? 'matched'
        : 'writerMissing'
    if (!change.path.endsWith('/getProfileLocale.ts')) return 'matched'
    if (change.from === profileAdapter()) return 'unconfigured'
    return bindings.profileLookups.some((item) => profileAdapter(item) === change.from)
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

export function alreadyRestored(root: string, changes: Change[]) {
  return (
    changes.length > 0 && changes.every((change) => matches(root, { ...change, from: change.to }))
  )
}

export function verifyIntegration(root: string, changes: Change[], partial = false) {
  const vite = changes.find((change) => change.path === 'vite.config.ts')
  const runtime = vite
    ? vite.from?.includes('studioVite({ i18next:')
      ? 'react-i18next'
      : 'use-intl'
    : 'next-intl'
  const reader = changes.find((change) => change.path.endsWith('/getProfileLocale.ts'))
  const bindings = profileFunctions(
    root,
    reader ? (reader.path.startsWith('src/') ? 'src/app' : 'app') : undefined,
  )
  const locales = changes.flatMap(({ path }) =>
    path.includes('shared/i18n/') && path.endsWith('.json')
      ? [path.slice(path.lastIndexOf('/') + 1, -5)]
      : [],
  )

  return {
    ...(partial
      ? {
          manual: manualIntegration(
            root,
            changes.find((c) => c.path.endsWith('/request.ts'))?.path,
          ),
        }
      : {}),
    restored: alreadyRestored(root, changes),
    runtime,
    declared: runtime === 'react-i18next' ? nativeCheck(root, false) : declaredIntl(root, runtime),
    installed:
      runtime === 'react-i18next'
        ? nativeCheck(root, true)
        : installedIntl(root, undefined, runtime),
    files: changes.map((change) => ({
      path: change.path,
      status: fileStatus(root, change, bindings, locales),
    })),
  }
}
export type Verification = ReturnType<typeof verifyIntegration>
