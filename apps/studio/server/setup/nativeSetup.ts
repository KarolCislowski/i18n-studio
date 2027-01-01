import { declaredNative, initializerPaths } from './nativeRuntime'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { jsonCatalogs, validateFeatureCatalogs } from '@i18n-studio/adapter-json'
import { discoverResources } from './i18nextResources'
import { projectFile } from './fileChanges'
import { validatedPolicy } from './policy'

export const shared = 'src/shared/i18n'
export const base = shared + '/studio'
const unsupported =
  'Review i18next manually. Use a single local initialization with initReactI18next, default separators and one directory of language JSON files per namespace.'

export function nativeSetup(root: string, dependencies: Record<string, unknown>) {
  if (!declaredNative(dependencies))
    return { issue: 'Automatic setup requires i18next 25 and react-i18next 16.' }
  try {
    const inventory = discoverResources(root)
    const { files, options, initializer } = inventory
    const digest = createHash('sha256')
    function snapshot(path: string) {
      const target = projectFile(root, path)
      const file = lstatSync(target, { throwIfNoEntry: false })
      if (!file) return
      if (!file.isFile() || file.nlink !== 1 || file.size > 2 * 1024 * 1024)
        throw Error('Unsupported file')
      digest.update(JSON.stringify([path, readFileSync(target, 'utf8')]))
    }
    snapshot('package.json')
    snapshot('i18n-studio.workspaces.json')
    if (
      lstatSync(projectFile(root, shared + '/StudioPreview.tsx'), { throwIfNoEntry: false }) ||
      lstatSync(projectFile(root, base), { throwIfNoEntry: false })
    )
      return {
        issue:
          'Check existing StudioPreview files and Studio catalogs before adding i18next preview.',
      }
    if (!inventory.initialized) {
      if (
        inventory.uncertain ||
        inventory.detected ||
        files.length ||
        inventory.warnings.length > 1 ||
        lstatSync(projectFile(root, shared), { throwIfNoEntry: false })
      )
        return { issue: unsupported }
      return {
        mode: 'new' as const,
        locales: [],
        files: [],
        defaultNS: 'translation',
        directories: { translation: shared },
        revision: digest.digest('hex'),
      }
    }
    if ((options.nsSeparator ?? ':') !== ':' || (options.keySeparator ?? '.') !== '.')
      return {
        issue:
          'Review i18next manually. Automatic preview requires the default keySeparator (.) and nsSeparator (:).',
      }
    if (inventory.warnings.length)
      return { issue: 'Check existing i18next resources. ' + inventory.warnings[0] }
    if (
      !initializer ||
      !initializerPaths.includes(initializer) ||
      !inventory.standard ||
      inventory.uncertain
    )
      return { issue: unsupported }
    if (!files.length || files.some((file) => file.source !== 'Import'))
      return {
        issue:
          'Review i18next resources. Import local JSON files from the initialization module before connecting Studio.',
      }
    snapshot(initializer)
    const locales = [...new Set(files.map((file) => file.locale))]
    validatedPolicy({ locales, defaultLocale: locales[0], strategy: 'browser', livePreview: true })
    const directories = Object.fromEntries(
      files.map((file) => [file.namespace, posix.dirname(file.path)]),
    )
    const defaultNS =
      options.defaultNS ?? (Array.isArray(options.ns) ? options.ns[0] : options.ns) ?? 'translation'
    if (
      typeof defaultNS !== 'string' ||
      !Object.hasOwn(directories, defaultNS) ||
      files.length !== locales.length * Object.keys(directories).length
    )
      return { issue: unsupported }
    validateFeatureCatalogs(base, directories)
    for (const file of files) {
      if (file.path !== directories[file.namespace] + '/' + file.locale + '.json')
        return { issue: unsupported }
      snapshot(file.path)
    }
    for (const directory of Object.values(directories))
      jsonCatalogs(projectFile(root, directory), locales).list()
    return {
      mode: 'existing' as const,
      initializer,
      locales,
      files,
      defaultNS,
      directories,
      revision: digest.digest('hex'),
    }
  } catch {
    return { issue: unsupported }
  }
}
export type NativeSetup = Extract<ReturnType<typeof nativeSetup>, { mode: string }>
