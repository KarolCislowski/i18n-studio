import { isLocalViewPath } from '../../shared/viewPath'
import type { StudioView } from 'dev-i18n-studio'
import type { RouteInventory } from '../../../server/integrations/contracts'
import { discoverPages, resolvePage, viewName } from './viewRoutes'

export function planReactViews(
  inventory: RouteInventory,
  manual: readonly StudioView[],
  samples: Readonly<Record<string, readonly string[]>> = {},
) {
  const views = manualReactViews(manual)
  const known = new Set(inventory.reactPatterns)
  if (Object.keys(samples).some((pattern) => !known.has(pattern)))
    throw Error('The selected route changed. Scan again.')
  if (!inventory.reactPatterns || (!inventory.files.length && views.size))
    return [...views.values()]
  for (const page of discoverPages(inventory)) {
    const values = samples[page.pattern]
    const path = resolvePage(page, values ?? [])
    if (values && (!path || values.length > page.parameters.length))
      throw Error('Check example values for ' + page.pattern + '.')
    if (path && !views.has(path)) views.set(path, { name: viewName(path), path })
  }
  return [...views.values()]
}

export function manualReactViews(manual: readonly StudioView[]) {
  const views = new Map<string, StudioView>()
  for (const { name, path } of manual) {
    if (!name.trim() || !isLocalViewPath(path))
      throw Error('Each view needs a name and a local path.')
    if (views.has(path)) throw Error('View paths must be unique.')
    views.set(path, { name, path })
  }
  return views
}
