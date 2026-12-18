import { npmTool } from './npm'
import { execFile, spawn } from 'node:child_process'
import { promisify } from 'node:util'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const pnpmFlags = ['--ignore-scripts', '--ignore-pnpmfile', '--ignore-workspace']
const classicFlags = ['--ignore-scripts', '--non-interactive', '--no-default-rc']

function supportsModernYarn(version: string) {
  const match = version.match(/^4\.([1-9]\d*)\.(?:0|[1-9]\d*)$/)
  return Number(match?.[1]) >= 18
}

export function packageTool(manager: string, version: string | undefined) {
  if (manager === 'npm') return npmTool(version)
  if (manager === 'Yarn' && version?.startsWith('1.22.'))
    return {
      binary: 'yarn',
      version,
      lock: 'yarn.lock',
      add: ['add', 'next-intl@^4', ...classicFlags],
      install: ['install', '--frozen-lockfile', ...classicFlags],
    } as const
  if (manager === 'Yarn' && version && supportsModernYarn(version))
    return {
      binary: 'yarn',
      version,
      lock: 'yarn.lock',
      add: ['add', 'next-intl@^4', '--mode=update-lockfile'],
      install: ['install', '--immutable', '--mode=skip-build'],
    } as const
  if (manager !== 'pnpm') throw Error('Unsupported package manager')
  return {
    binary: 'pnpm',
    lock: 'pnpm-lock.yaml',
    add: ['add', 'next-intl@^4', '--lockfile-only', ...pnpmFlags],
    install: ['install', '--frozen-lockfile', ...pnpmFlags],
  } as const
}

export function supportsYarn(root: string, declaration: string) {
  const version = declaration.match(/^yarn@(\d+\.\d+\.\d+)(?:\+sha\d+\.[a-f0-9]+)?$/)?.[1]
  if (!version) return false
  const classic = version.startsWith('1.22.')
  if (!classic && !supportsModernYarn(version)) return false
  const stat = (name: string) => lstatSync(join(root, name), { throwIfNoEntry: false })
  if (['.yarnrc', '.pnp.js', '.pnp.cjs', '.pnp.loader.mjs'].some((name) => stat(name))) return false
  const config = stat('.yarnrc.yml')
  if (classic && config) return false
  if (
    !classic &&
    (!config?.isFile() ||
      config.size > 1024 ||
      !/^nodeLinker: +node-modules$/.test(readFileSync(join(root, '.yarnrc.yml'), 'utf8').trim()))
  )
    return false
  const lock = stat('yarn.lock')
  if (!lock) return true
  if (!lock.isFile() || lock.nlink !== 1 || lock.size > 16 * 1024 * 1024) return false
  const header = readFileSync(join(root, 'yarn.lock'), 'utf8').slice(0, 512)
  return classic ? /^# yarn lockfile v1$/m.test(header) : /^__metadata:$/m.test(header)
}

export async function runPackageTool(
  cwd: string,
  args: string[],
  tool: ReturnType<typeof packageTool>,
) {
  const env =
    tool.binary === 'yarn'
      ? {
          ...process.env,
          CI: 'true',
          YARN_IGNORE_PATH: '1',
          YARN_ENABLE_SCRIPTS: 'false',
          YARN_ENABLE_TELEMETRY: '0',
        }
      : { ...process.env, CI: 'true' }
  if (tool.binary !== 'pnpm') {
    const { stdout } = await promisify(execFile)(tool.binary, ['--version'], {
      cwd,
      env,
      timeout: 30000,
    })
    const version = stdout.trim()
    if (tool.version ? version !== tool.version : !/^(?:10|11)\.\d+\.\d+$/.test(version))
      throw Error('Unexpected package manager version')
  }
  await new Promise<void>((resolve, reject) => {
    const child = spawn(tool.binary, args, { cwd, stdio: 'ignore', timeout: 180000, env })
    child.once('error', reject)
    child.once('close', (code) => (code === 0 ? resolve() : reject(Error('Installation failed'))))
  })
}
