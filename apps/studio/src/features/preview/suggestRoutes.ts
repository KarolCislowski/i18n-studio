import type { StudioView } from 'dev-i18n-studio'

export function suggestRoutes(views: StudioView[], recent: string[], query: string) {
  const names = new Map(views.map((view) => [view.path, view.name]))
  const needle = query.trim().toLowerCase()
  return [...new Set([...recent, ...names.keys()])]
    .map((path) => ({ path, name: names.get(path), recent: recent.includes(path) }))
    .filter(
      ({ path, name }) =>
        path.toLowerCase().includes(needle) || name?.toLowerCase().includes(needle),
    )
}
