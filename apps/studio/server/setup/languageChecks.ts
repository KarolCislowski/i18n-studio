import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, basename, join } from 'node:path'
import { routePlan } from '../../src/features/setup-wizard/routePlan'
import { projectFile } from './fileChanges'
import { nextFramework } from './routes'
import { proxySource, type PrefixSetup } from './urlTemplates'

export class LanguageConflict extends Error {}

export function catalogConflict(root: string, path: string) {
  const directory = dirname(projectFile(root, path))
  if (!lstatSync(directory, { throwIfNoEntry: false })) return
  const name = readdirSync(directory).find(
    (file) => file.toLowerCase() === basename(path).toLowerCase(),
  )
  if (name)
    return (
      'Preserve ' +
      join(dirname(path), name) +
      '. Check its contents and filename before merging translations.'
    )
}

// Reconstruct the original routes and require the current proxy to match the inventory.
export function checkPrefix(root: string, policy: PrefixSetup, added: string[]) {
  const inventory = nextFramework.scanRoutes(root)
  const { app, routingFiles, warnings, publicAssets = [] } = inventory
  const proxy = app === 'src/app' ? 'src/proxy.ts' : 'proxy.ts'
  if (
    !app ||
    routingFiles?.length !== 1 ||
    routingFiles[0] !== proxy ||
    warnings.some(
      (w) => !w.startsWith('Check Next.js settings') && !w.startsWith('Review ' + proxy + ' '),
    )
  )
    throw new LanguageConflict(
      'Check routing files and scan warnings before updating language prefixes.',
    )
  const localized = app + '/[locale]/'
  const files = inventory.files.map((file) => {
    if (file.startsWith(localized) && /\/page\.[jt]sx?$/.test(file))
      return app + '/' + file.slice(localized.length)
    if (
      !file.startsWith(localized) &&
      /^\/(api|webhooks?)\//.test(file.slice(app.length)) &&
      /\/route\.[jt]sx?$/.test(file)
    )
      return file
    throw new LanguageConflict('Review the route at ' + file + ' before adding a prefix.')
  })
  const paths: string[] = []
  for (const row of routePlan({ ...inventory, files }, policy)) {
    if (row.action === 'keep') continue
    if (row.action === 'review' || row.redirectWarning)
      throw new LanguageConflict(
        'Review ' +
          localized +
          row.file.slice(app.length + 1) +
          ' for a conflicting language prefix.',
      )
    paths.push(row.current.slice(policy.basePath?.length ?? 0) || '/')
  }
  for (const asset of publicAssets)
    if (added.some((code) => asset.split('/')[1]?.toLowerCase() === code.toLowerCase()))
      throw new LanguageConflict('Resolve the language prefix conflict with public' + asset + '.')
  const file = projectFile(root, proxy)
  if (
    !paths.length ||
    !lstatSync(file).isFile() ||
    lstatSync(file).size > 256 * 1024 ||
    readFileSync(file, 'utf8').replaceAll('\r\n', '\n') !== proxySource(paths, publicAssets, policy)
  )
    throw new LanguageConflict('Review ' + proxy + ' against the current routes and public assets.')
  return paths.length
}
