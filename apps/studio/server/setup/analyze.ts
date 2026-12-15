import { templates } from './templates'
import { lstatSync, readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'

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
    throw new Error('Run i18n-studio init in the application directory containing package.json.')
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
function packageManager(root: string, manifest: Record<string, unknown>) {
  let manager = ''
  let pnp = false
  let workspace = false
  const managers = new Set<string>()
  for (let dir = root; ; dir = dirname(dir)) {
    const current = dir === root ? manifest : file(dir, 'package.json') ? manifestAt(dir) : {}
    if (dir === root || current.workspaces || file(dir, 'pnpm-workspace.yaml')) {
      workspace ||= !!current.workspaces || file(dir, 'pnpm-workspace.yaml')
      pnp ||= file(dir, '.pnp.cjs')
      const name =
        typeof current.packageManager === 'string'
          ? current.packageManager.split('@')[0]
          : undefined
      const declared = [...locks.values()].find((item) => item.toLowerCase() === name)
      const found = new Set(
        [...locks].filter(([path]) => file(dir, path)).map(([, label]) => label),
      )
      if (declared) managers.add(declared)
      for (const item of found) managers.add(item)
      manager ||= declared ?? (found.size > 1 ? 'Conflicting lockfiles' : ([...found][0] ?? ''))
    }
    if (
      dirname(dir) === dir ||
      directory(dir, '.git') ||
      file(dir, '.git') ||
      current.workspaces ||
      file(dir, 'pnpm-workspace.yaml')
    )
      break
  }
  return { manager: manager || 'Unknown', pnp, workspace, conflictingManagers: managers.size > 1 }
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

export function analyzeProject(root: string) {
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
  return {
    name: typeof manifest.name === 'string' && manifest.name ? manifest.name : basename(root),
    next: version('next'),
    react: version('react'),
    intl: version('next-intl'),
    runtimeIntl: typeof record(manifest.dependencies)['next-intl'] === 'string',
    integration: integrationFiles(root, app),
    typescript: file(root, 'tsconfig.json') || !!version('typescript'),
    router:
      app && pages ? 'Mixed routers' : app ? 'App Router' : pages ? 'Pages Router' : 'Unknown',
    directories,
    routingFiles,
    libraries: [
      'next-intl',
      'next-i18next',
      'react-i18next',
      'i18next',
      'react-intl',
      '@lingui/react',
    ].filter((name) => version(name)),
    studio: file(root, 'i18n-studio.config.ts'),
    ...packageManager(root, manifest),
  }
}
export type ProjectReport = ReturnType<typeof analyzeProject>
