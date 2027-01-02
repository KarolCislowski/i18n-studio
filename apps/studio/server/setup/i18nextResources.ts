import { lstatSync, readFileSync, opendirSync } from 'node:fs'
import { localeCode } from '../../src/shared/localeCode'
import { projectFile } from './fileChanges'
import { parseSettings, namespace, type Resource, type Settings } from './i18nextOptions'
import { catalogLocations } from './existing'

const entries = [
  'i18n',
  'i18next',
  'i18n/index',
  'src/i18n',
  'src/i18next',
  'src/i18n/index',
  'src/shared/i18n/index',
  'src/main',
  'src/index',
]

function safe(path: string) {
  return (
    path.length <= 300 &&
    path.split('/').every((part) => /^[\w-][\w.-]*$/.test(part) && part !== 'node_modules')
  )
}
export function discoverResources(root: string, mode: 'all' | 'imports' = 'all') {
  const warnings = new Set<string>()
  type Source = 'Directory' | 'Import' | 'Backend'
  const files: (Resource & { source: Source })[] = []
  let remaining = 16 * 1024 * 1024
  let budget = 2000
  function read(path: string, max: number) {
    if (!safe(path)) throw Error('Unsafe path')
    const target = projectFile(root, path)
    const info = lstatSync(target, { throwIfNoEntry: false })
    if (!info) return
    if (!info.isFile() || info.nlink !== 1 || info.size > max || (remaining -= info.size) < 0)
      throw Error('Invalid file')
    return readFileSync(target, 'utf8')
  }
  let incomplete = false
  let detected = false
  const configs: (Settings & { path: string })[] = []
  for (const base of entries) {
    for (const ext of ['ts', 'tsx', 'js', 'jsx', 'mjs']) {
      const path = base + '.' + ext
      try {
        const source = read(path, 512000)
        if (source?.includes('i18next')) {
          detected = true
          configs.push(...parseSettings(path, source).map((settings) => ({ ...settings, path })))
        }
      } catch {
        incomplete = true
        warnings.add('Cannot inspect ' + path + '. Check the file and TypeScript installation.')
      }
    }
  }
  if (configs.length > 1)
    warnings.add('Multiple i18next initializers found. Review the active configuration.')
  if (!configs.length)
    warnings.add('No static i18next initialization found. Review the suggested paths.')
  const config = configs.length === 1 ? configs[0] : undefined
  const options = config?.options ?? {}
  for (const warning of config?.warnings ?? []) warnings.add(warning)
  const mapped = new Set<string>()
  const seen = new Set<string>()
  function add(resource: Resource, source: Source) {
    const { locale, namespace, path } = resource
    if (!safe(path)) {
      warnings.add('Skipped an unsafe resource import.')
      return
    }
    if (files.length >= 500) {
      warnings.add('Resource limit reached. Results are partial.')
      return
    }
    try {
      const data = JSON.parse(read(path, 2 * 1024 * 1024) ?? '')
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('Invalid catalog')
    } catch {
      warnings.add('Cannot read JSON object at ' + path + '.')
      return
    }
    const key = localeCode(locale) + ' / ' + namespace
    if (seen.has(key)) warnings.add('Multiple resources for ' + key + '. Choose a file below.')
    if (mapped.has(path)) warnings.add('Shared resource at ' + path + '. Review its bindings.')
    mapped.add(path)
    seen.add(key)
    files.push({ ...resource, source })
  }
  for (const entry of config?.imports ?? []) add(entry, 'Import')
  function scan(directory: string, source: Source, language?: string) {
    try {
      const target = projectFile(root, directory)
      const info = lstatSync(target, { throwIfNoEntry: false })
      if (!info) return
      if (!info.isDirectory()) throw Error('Invalid directory')
      const dir = opendirSync(target)
      try {
        for (let entry = dir.readSync(); entry; entry = dir.readSync()) {
          if (--budget < 0) {
            warnings.add('Directory limit reached. Results are partial.')
            break
          }
          const path = directory + '/' + entry.name
          if (!safe(path) || entry.isSymbolicLink()) {
            warnings.add('Skipped links or unsupported names in ' + directory + '.')
            continue
          }
          if (!language && entry.isDirectory() && localeCode(entry.name))
            scan(path, source, entry.name)
          if (!entry.name.endsWith('.json') || mapped.has(path)) continue
          const name = entry.name.slice(0, -5)
          if (language && namespace(name)) add({ locale: language, namespace: name, path }, source)
          else if (!language && localeCode(name)) {
            const ns =
              typeof options.defaultNS === 'string'
                ? options.defaultNS
                : Array.isArray(options.ns)
                  ? options.ns[0]
                  : options.ns
            warnings.add('Check the inferred namespace for flat language files.')
            add(
              { locale: name, namespace: typeof ns === 'string' ? ns : 'translation', path },
              source,
            )
          }
        }
      } finally {
        dir.closeSync()
      }
    } catch {
      warnings.add('Cannot inspect ' + directory + '.')
    }
  }
  if (mode === 'all')
    for (const directory of new Set([
      ...catalogLocations,
      ...(config?.directory ? [config.directory] : []),
    ]))
      scan(directory, directory === config?.directory ? 'Backend' : 'Directory')
  files.sort(
    (a, b) =>
      a.locale.localeCompare(b.locale) ||
      a.namespace.localeCompare(b.namespace) ||
      a.path.localeCompare(b.path),
  )
  return {
    files,
    options,
    detected,
    initializer: config?.path,
    standard: config?.standard,
    initialized: configs.length === 1,
    ...(incomplete || configs.length > 1 || config?.uncertain ? { uncertain: true } : {}),
    warnings: [...warnings],
  }
}
