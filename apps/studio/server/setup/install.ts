import { npmIntlVersion } from './npm'
import { installedIntl } from './verification'
import { packageTool, type runPackageTool } from './packageTool'
import { lstatSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validatePackageUpdate } from './packageRecovery'
import type { recoveryStore } from './recovery'
import { integrationPlan } from '../../src/features/setup-wizard/integrationPlan'
import type { ProjectReport } from './analyze'
import { commit, matches, reverse } from './fileChanges'

const manifest = 'package.json'

type Snapshot = { tool: ReturnType<typeof packageTool>; manifest: string; lock: string | undefined }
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
  const tool = packageTool(report.manager, report.managerVersion)
  return { tool, manifest: source, lock: read(root, tool.lock) }
}

async function stage(snapshot: Snapshot, run: typeof runPackageTool) {
  const { tool } = snapshot
  const { lock } = tool
  const dir = mkdtempSync(join(tmpdir(), 'studio-dependency-'))
  try {
    writeFileSync(join(dir, manifest), snapshot.manifest)
    if (snapshot.lock !== undefined) writeFileSync(join(dir, lock), snapshot.lock)
    if (tool.binary === 'yarn' && tool.version.startsWith('4.'))
      writeFileSync(join(dir, '.yarnrc.yml'), 'nodeLinker: node-modules\n')
    await run(dir, [...tool.add], tool)
    const source = read(dir, manifest)
    const resolved = read(dir, lock)
    if (!source || !resolved) throw Error('Missing staged package files')
    validatePackageUpdate(snapshot.manifest, source)
    const expectedVersion = tool.binary === 'npm' ? npmIntlVersion(resolved, source) : undefined
    const changes = [
      { path: manifest, from: snapshot.manifest, to: source },
      { path: lock, from: snapshot.lock, to: resolved },
    ]
    return { changes, expectedVersion }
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
  run: typeof runPackageTool,
  check: () => void,
  checkRoot: () => void,
  store: ReturnType<typeof recoveryStore>,
) {
  const { changes, expectedVersion } = await stage(snapshot, run).catch(() => {
    throw new InstallationFailure('resolve')
  })
  check()
  const undo = reverse(changes)
  store.beginInstall(undo)
  try {
    commit(root, changes)
  } catch {
    store.interruptInstall()
    throw new InstallationFailure('conflict')
  }
  try {
    await run(root, [...snapshot.tool.install], snapshot.tool)
    checkRoot()
    if (!installedIntl(root, expectedVersion)) throw Error('Missing next-intl 4')
    if (!undo.every((change) => matches(root, change))) throw Error('Package files changed')
  } catch {
    try {
      checkRoot()
      store.check()
      commit(root, undo)
    } catch {
      store.interruptInstall()
      throw new InstallationFailure('conflict')
    }
    store.clear()
    throw new InstallationFailure('restored')
  }
  store.clear()
}
