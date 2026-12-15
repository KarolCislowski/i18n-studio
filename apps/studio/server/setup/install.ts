import { spawn } from 'node:child_process'
import { lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { integrationPlan } from '../../src/features/setup-wizard/integrationPlan'
import type { ProjectReport } from './analyze'
import { commit, matches, reverse } from './fileChanges'

const manifest = 'package.json'
const lock = 'pnpm-lock.yaml'
type Snapshot = { manifest: string; lock: string | undefined }
function read(root: string, name: string) {
  const path = join(root, name)
  const stat = lstatSync(path, { throwIfNoEntry: false })
  if (!stat) return undefined
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 16 * 1024 * 1024)
    throw Error('Unexpected package file')
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path))
}

export function packageSnapshot(root: string, report: ProjectReport): Snapshot | undefined {
  if (!report.installSupported) return
  const plan = integrationPlan(report, {
    locales: ['en'],
    defaultLocale: 'en',
    strategy: 'browser',
  })
  if (!plan.dependency?.canInstall) return
  const source = read(root, manifest)
  if (!source) throw Error('Missing package.json')
  return { manifest: source, lock: read(root, lock) }
}

export function runPnpm(cwd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn('pnpm', args, {
      cwd,
      stdio: 'ignore',
      timeout: 180000,
      env: { ...process.env, CI: 'true' },
    })
    child.once('error', reject)
    child.once('close', (code) => (code === 0 ? resolve() : reject(Error('pnpm failed'))))
  })
}

const flags = ['--ignore-scripts', '--ignore-pnpmfile', '--ignore-workspace']
async function stage(snapshot: Snapshot, run: typeof runPnpm) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-pnpm-'))
  try {
    writeFileSync(join(dir, manifest), snapshot.manifest)
    if (snapshot.lock !== undefined) writeFileSync(join(dir, lock), snapshot.lock)
    await run(dir, ['add', 'next-intl@^4', '--lockfile-only', ...flags])
    const source = read(dir, manifest)
    const resolved = read(dir, lock)
    if (!source || !resolved) throw Error('Missing staged package files')
    const pkg = JSON.parse(source)
    const expected = JSON.parse(snapshot.manifest)
    const version = pkg.dependencies?.['next-intl']
    if (typeof version !== 'string' || !/^([~^])?4\.\d+\.\d+$/.test(version))
      throw Error('Unexpected version')
    expected.dependencies = { ...expected.dependencies, 'next-intl': version }
    if (!isDeepStrictEqual(pkg, expected)) throw Error('Unexpected manifest changes')
    return [
      { path: manifest, from: snapshot.manifest, to: source },
      { path: lock, from: snapshot.lock, to: resolved },
    ]
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

export class InstallationFailure extends Error {
  constructor(readonly reason: 'resolve' | 'restored' | 'conflict') {
    super(reason)
  }
}

export async function installDependency(
  root: string,
  snapshot: Snapshot,
  run: typeof runPnpm,
  check: () => void,
  checkRoot: () => void,
) {
  const changes = await stage(snapshot, run).catch(() => {
    throw new InstallationFailure('resolve')
  })
  check()
  commit(root, changes)
  const undo = reverse(changes)
  try {
    await run(root, ['install', '--frozen-lockfile', ...flags])
    checkRoot()
    const installed = JSON.parse(
      readFileSync(join(root, 'node_modules/next-intl/package.json'), 'utf8'),
    )
    if (
      installed.name !== 'next-intl' ||
      typeof installed.version !== 'string' ||
      !/^4\.\d+\.\d+$/.test(installed.version)
    )
      throw Error('Missing next-intl 4')
    if (!undo.every((change) => matches(root, change))) throw Error('Package files changed')
  } catch {
    try {
      checkRoot()
      commit(root, undo)
    } catch {
      throw new InstallationFailure('conflict')
    }
    throw new InstallationFailure('restored')
  }
}
