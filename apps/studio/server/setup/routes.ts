import { readdirSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { routingInfo } from './analyze'

import type { FrameworkAdapter, RouteInventory } from '../integrations/contracts'
export const nextFramework = { scanRoutes } satisfies FrameworkAdapter

function scanRoutes(root: string): RouteInventory {
  const { app, pages, routingFiles } = routingInfo(root)
  if (!app)
    return {
      app: null,
      files: [],
      warnings: ['No App Router directory found. This preview requires app or src/app.'],
    }
  const files: string[] = []
  const publicAssets: string[] = []
  const warnings = new Set<string>()
  if (pages)
    warnings.add('Pages Router routes are outside this preview. Check for overlapping addresses.')
  for (const path of routingFiles)
    warnings.add('Review ' + path + ' for existing redirects and matcher rules.')
  if (
    ['ts', 'js', 'mjs', 'cjs', 'mts', 'cts'].some((ext) =>
      lstatSync(join(root, 'next.config.' + ext), { throwIfNoEntry: false }),
    )
  )
    warnings.add(
      'Check Next.js settings for basePath, rewrites, redirects and custom page extensions. The preview uses default file conventions.',
    )
  let budget = 10000
  function visit(path: string, depth: number, assets = false) {
    if (depth > 32 || budget <= 0) {
      warnings.add('Scan limit reached. Some routes may be missing.')
      return
    }
    let entries
    try {
      entries = readdirSync(join(root, path), { withFileTypes: true })
    } catch {
      warnings.add('Some directories could not be read. The preview may be incomplete.')
      return
    }
    for (const entry of entries) {
      if (--budget < 0) {
        warnings.add('Scan limit reached. Some routes may be missing.')
        return
      }
      const { name } = entry
      if ((!assets && name.startsWith('_')) || name.startsWith('.') || name === 'node_modules')
        continue
      if (entry.isSymbolicLink()) {
        warnings.add('Symbolic links were skipped. Check linked routes manually.')
        continue
      }
      const child = path + '/' + name
      if (entry.isDirectory()) visit(child, depth + 1, assets)
      else if (assets) {
        if (entry.isFile() && !name.includes('.')) publicAssets.push(child.slice('public'.length))
      } else if (entry.isFile() && /^(page|route)\.[jt]sx?$/.test(name)) files.push(child)
    }
  }
  visit(app, 0)
  const publicRoot = lstatSync(join(root, 'public'), { throwIfNoEntry: false })
  if (publicRoot?.isDirectory()) visit('public', 0, true)
  else if (publicRoot)
    warnings.add('Check the public directory manually. Linked assets are outside this scan.')
  return {
    app,
    routingFiles,
    publicAssets: publicAssets.sort(),
    files: files.sort(),
    warnings: [...warnings],
  }
}
