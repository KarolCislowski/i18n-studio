import { nativeSetup } from './nativeSetup'
import { i18nextStatus } from '../integrations/i18next'
import { detectBasePath } from './basePath'
import { profileFunctions } from './profileFunctions'
import { supportsNpm } from './npm'
import { supportsYarn } from './packageTool'
import { templates } from './templates'
import { lstatSync, readFileSync } from 'node:fs'
import { basename, dirname, join, relative, matchesGlob } from 'node:path'

function file(root: string, path: string) {
  return lstatSync(join(root, path), { throwIfNoEntry: false })?.isFile() ?? false
}
function directory(root: string, path: string) {
  return lstatSync(join(root, path), { throwIfNoEntry: false })?.isDirectory() ?? false
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : {}
}
function manifestAt(root: string) {
  if (!file(root, 'package.json'))
    throw new Error(
      'Run dev-i18n-studio init in the application directory containing package.json.',
    )
  try {
    const value: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
    return record(value)
  } catch {
    throw new Error('Could not read package.json. Check that it contains a valid JSON object.')
  }
}
const locks = new Map([
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'Yarn'],
  ['bun.lock', 'Bun'],
  ['bun.lockb', 'Bun'],
])
type WorkspaceRole = 'standalone' | 'root' | 'member' | 'unmatched' | 'unknown'
function workspaceRole(root: string, dir: string, workspaces: unknown): WorkspaceRole {
  if (root === dir) return 'root'
  const patterns = Array.isArray(workspaces) ? workspaces : record(workspaces).packages
  if (
    !Array.isArray(patterns) ||
    !patterns.length ||
    !patterns.every(
      (pattern) => typeof pattern === 'string' && /^[a-zA-Z0-9_.*@/-]+$/.test(pattern),
    )
  )
    return 'unknown'
  return patterns.some((pattern) => matchesGlob(relative(dir, root), pattern.replace(/\/$/, '')))
    ? 'member'
    : 'unmatched'
}

function packageManager(root: string, manifest: Record<string, unknown>) {
  let manager = ''
  let managerVersion: string | undefined
  let pnp = false
  let role: WorkspaceRole = 'standalone'
  const lockfiles: { path: string; scope: 'App' | 'Workspace' }[] = []
  const managers = new Set<string>()
  let unsupportedManager = false
  let irregularLock = false
  for (let dir = root; ; dir = dirname(dir)) {
    const current = dir === root ? manifest : file(dir, 'package.json') ? manifestAt(dir) : {}
    const pnpmWorkspace = file(dir, 'pnpm-workspace.yaml')
    if (current.workspaces || pnpmWorkspace)
      role = workspaceRole(root, dir, pnpmWorkspace ? undefined : current.workspaces)
    if (dir === root || role !== 'standalone') {
      pnp ||= file(dir, '.pnp.cjs')
      const declaration = typeof current.packageManager === 'string' ? current.packageManager : ''
      const declared = [...locks.values()].find(
        (item) => item.toLowerCase() === declaration.split('@')[0],
      )
      if (declaration && !declared) unsupportedManager = true
      if (declared) {
        managers.add(declared)
        manager ||= declared
        if (manager === declared)
          managerVersion ??= declaration.match(/@(\d+\.\d+\.\d+)(?:\+[^\s]+)?$/)?.[1]
      }
      for (const [path, label] of locks) {
        const info = lstatSync(join(dir, path), { throwIfNoEntry: false })
        if (!info) continue
        irregularLock ||= !info.isFile()
        managers.add(label)
        lockfiles.push({ path, scope: dir === root ? 'App' : 'Workspace' })
      }
    }
    if (
      dirname(dir) === dir ||
      directory(dir, '.git') ||
      file(dir, '.git') ||
      role !== 'standalone'
    )
      break
  }
  manager ||= managers.size > 1 ? 'Conflicting lockfiles' : ([...managers][0] ?? 'Unknown')
  return {
    manager,
    managerVersion,
    lockfiles,
    irregularLock,
    unsupportedManager,
    pnp,
    workspace: role !== 'standalone',
    workspaceRole: role,
    conflictingManagers: managers.size > 1,
  }
}

function integrationFiles(root: string, app: string | undefined) {
  const prefix = app === 'src/app' ? 'src/' : ''
  const stat = (path: string) => lstatSync(join(root, path), { throwIfNoEntry: false })
  const shared = stat(prefix + 'shared')
  const occupied = !!shared && (!shared.isDirectory() || !!stat(prefix + 'shared/i18n'))
  const configs = ['ts', 'js', 'mjs', 'cjs', 'mts', 'cts']
    .map((ext) => 'next.config.' + ext)
    .filter((path) => stat(path))
  const layout =
    app &&
    ['tsx', 'jsx', 'js', 'ts'].map((ext) => app + '/layout.' + ext).find((path) => file(root, path))
  function matches(path: string, pattern: RegExp) {
    const info = stat(path)
    if (!info?.isFile() || info.size > 512000) return false
    try {
      return pattern.test(readFileSync(join(root, path), 'utf8'))
    } catch {
      return false
    }
  }
  return {
    ...templates(root, layout, configs[0]),
    configs,
    basePath: detectBasePath(root, configs),
    layout,
    occupied,
    staticExport: configs.some((path) => matches(path, /\boutput["']?\s*:\s*["']export["']/)),
    plugin: configs.some((path) => matches(path, /next-intl\/plugin/)),
    aliases: ['tsconfig.json', 'jsconfig.json'].some((path) => matches(path, /"paths"\s*:/)),
    existingRequest: ['', 'src/'].some(
      (base) =>
        (!base || directory(root, 'src')) &&
        directory(root, base + 'i18n') &&
        ['ts', 'js'].some((ext) => file(root, base + 'i18n/request.' + ext)),
    ),
  }
}

export function routingInfo(root: string) {
  const src = directory(root, 'src')
  function router(name: string) {
    if (directory(root, name)) return name
    if (src && directory(root, 'src/' + name)) return 'src/' + name
  }
  const app = router('app')
  const pages = router('pages')
  const directories = [app, pages].filter((path): path is string => !!path)
  const routingFiles = (src ? ['', 'src/'] : [''])
    .flatMap((prefix) =>
      ['proxy', 'middleware'].flatMap((name) =>
        ['ts', 'js'].map((ext) => prefix + name + '.' + ext),
      ),
    )
    .filter((path) => file(root, path))
  return { app, pages, directories, routingFiles }
}

function inspectStack(root: string) {
  const manifest = manifestAt(root)
  const dependencies: Record<string, unknown> = {
    ...record(manifest.devDependencies),
    ...record(manifest.dependencies),
  }
  function version(name: string) {
    const value = dependencies[name]
    if (typeof value !== 'string') return null
    return /^[~^<>=*0-9][0-9a-zA-Z.*+<>~^|= -]*$/.test(value) ? value : 'Declared'
  }
  const next = version('next')
  const vite = version('vite')
  const reactApp = vite && version('react') && version('react-dom')
  const dev = record(manifest.scripts).dev
  const { app, pages, directories, routingFiles } = routingInfo(root)
  const libraries = [
    'next-intl',
    'use-intl',
    'next-i18next',
    'react-i18next',
    'i18next',
    'react-intl',
    '@lingui/react',
  ].filter((name) => version(name))
  const stack = {
    name: typeof manifest.name === 'string' && manifest.name ? manifest.name : basename(root),
    next,
    vite,
    reactDom: version('react-dom'),
    useIntl: version('use-intl'),
    runtimeUseIntl: typeof record(manifest.dependencies)['use-intl'] === 'string',
    viteScript: typeof dev === 'string' && /^vite(?:\s|$)/.test(dev.trim()),
    framework: next ? (reactApp ? 'ambiguous' : 'next') : reactApp ? 'react' : 'unknown',
    react: version('react'),
    intl: version('next-intl'),
    runtimeIntl: typeof record(manifest.dependencies)['next-intl'] === 'string',
    typescript: file(root, 'tsconfig.json') || !!version('typescript'),
    router:
      app && pages ? 'Mixed routers' : app ? 'App Router' : pages ? 'Pages Router' : 'Unknown',
    directories,
    routingFiles,
    libraries,
    i18next: i18nextStatus(libraries, record(manifest.dependencies)),
    studioDependency: !!version('dev-i18n-studio'),
    studio: file(root, 'i18n-studio.config.ts'),
    ...packageManager(root, manifest),
  }
  return { app, stack, manifest, dependencies }
}

export function analyzeStack(root: string) {
  return inspectStack(root).stack
}

export function analyzeProject(root: string) {
  const { app, stack, manifest, dependencies } = inspectStack(root)
  return {
    ...stack,
    ...(stack.i18next === 'paired' &&
    stack.framework === 'react' &&
    stack.studioDependency &&
    !stack.studio
      ? { nativeSetup: nativeSetup(root, dependencies) }
      : {}),
    integration: integrationFiles(root, app),
    ...profileFunctions(root, app),
    installSupported:
      process.platform !== 'win32' &&
      ((supportsNpm(root, manifest.packageManager) &&
        !manifest.overrides &&
        !manifest.devEngines &&
        !manifest.optionalDependencies) ||
        (typeof manifest.packageManager === 'string' &&
          (/^pnpm@12\.\d+\.\d+(?:\+sha\d+\.[a-f0-9]+)?$/.test(manifest.packageManager) ||
            (supportsYarn(root, manifest.packageManager) &&
              !manifest.installConfig &&
              !manifest.resolutions &&
              !manifest.dependenciesMeta)))) &&
      !manifest.pnpm &&
      !manifest.packageManagerConfig &&
      !['.npmrc', '.pnpmfile.cjs', 'pnpmfile.cjs', '.pnpmfile.mjs'].some((name) =>
        lstatSync(join(root, name), { throwIfNoEntry: false }),
      ) &&
      !lstatSync(join(root, 'node_modules'), { throwIfNoEntry: false })?.isSymbolicLink() &&
      Object.values(dependencies).every(
        (value) => typeof value === 'string' && !/[:/]/.test(value),
      ) &&
      ['package.json', 'pnpm-lock.yaml'].every((name) => {
        const info = lstatSync(join(root, name), { throwIfNoEntry: false })
        return !info || (info.isFile() && info.nlink === 1 && info.size <= 16 * 1024 * 1024)
      }),
  }
}
export type ProjectReport = ReturnType<typeof analyzeProject>
