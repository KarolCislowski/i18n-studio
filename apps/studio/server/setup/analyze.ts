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
  for (let dir = root; ; dir = dirname(dir)) {
    const current = dir === root ? manifest : file(dir, 'package.json') ? manifestAt(dir) : {}
    if (dir === root || current.workspaces || file(dir, 'pnpm-workspace.yaml')) {
      pnp ||= file(dir, '.pnp.cjs')
      const name =
        typeof current.packageManager === 'string'
          ? current.packageManager.split('@')[0]
          : undefined
      const declared = [...locks.values()].find((item) => item.toLowerCase() === name)
      const found = new Set(
        [...locks].filter(([path]) => file(dir, path)).map(([, label]) => label),
      )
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
  return { manager: manager || 'Unknown', pnp }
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
