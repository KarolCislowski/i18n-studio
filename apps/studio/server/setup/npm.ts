import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const flags = [
  '--ignore-scripts',
  '--no-audit',
  '--no-fund',
  '--workspaces=false',
  '--global=false',
  '--package-lock=true',
]
export function npmTool(version: string | undefined) {
  return {
    binary: 'npm',
    version,
    lock: 'package-lock.json',
    add: ['install', 'next-intl@^4', '--save-prod', '--package-lock-only', ...flags],
    install: ['install', '--no-save', ...flags],
  } as const
}

function packages(source: string) {
  const lock = JSON.parse(source)
  const root = lock?.packages?.['']
  if (
    lock?.lockfileVersion !== 3 ||
    !root ||
    typeof root !== 'object' ||
    Array.isArray(root) ||
    root.workspaces ||
    Object.values(lock.packages).some((entry) => !!(entry as { link?: boolean })?.link)
  )
    throw Error('Expected a standalone npm v3 lockfile')
  return lock.packages
}

export function supportsNpm(root: string, declaration: unknown) {
  if (
    declaration !== undefined &&
    (typeof declaration !== 'string' ||
      !/^npm@(?:10|11)\.\d+\.\d+(?:\+sha\d+\.[a-f0-9]+)?$/.test(declaration))
  )
    return false
  if (lstatSync(join(root, 'npm-shrinkwrap.json'), { throwIfNoEntry: false })) return false
  const path = join(root, 'package-lock.json')
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return declaration !== undefined
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 16 * 1024 * 1024) return false
  try {
    packages(new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path)))
    return true
  } catch {
    return false
  }
}

export function npmIntlVersion(lock: string, manifest: string): string {
  const entries = packages(lock)
  const version = entries['node_modules/next-intl']?.version
  const range = JSON.parse(manifest).dependencies['next-intl']
  if (
    typeof version !== 'string' ||
    !/^4\.\d+\.\d+$/.test(version) ||
    entries[''].dependencies?.['next-intl'] !== range ||
    !['^4', version, '^' + version, '~' + version].includes(range)
  )
    throw Error('Unexpected next-intl resolution')
  return version
}
