import { scanSources } from '../../setup/scanSources'
import type { FrameworkAdapter, RouteInventory } from '../contracts'
import { readRouter } from './readRouter'

export const reactFramework: FrameworkAdapter = {
  async scanRoutes(root, signal = new AbortController().signal): Promise<RouteInventory> {
    const files: string[] = []
    const warnings = new Set<string>()
    const patterns = new Set<string>()
    const stats = await scanSources(root, new Map(), signal, readRouter, (result, path) => {
      files.push(path)
      for (const pattern of result.patterns) {
        if (patterns.size >= 1000) {
          warnings.add('Route limit reached. Add further views manually.')
          break
        }
        patterns.add(pattern)
      }
      for (const issue of result.issues) warnings.add(path + ' · ' + issue)
      return true
    })
    stats.checkExclusions()
    if (stats.skipped)
      warnings.add('Some source files could not be scanned. Check missing views manually.')
    if (!files.length) {
      patterns.add('/')
      warnings.add('No React Router declarations found. Start with Home or add views manually.')
    }
    return {
      app: null,
      files: files.sort(),
      warnings: [...warnings].sort(),
      reactPatterns: [...patterns].sort(),
    }
  },
}
