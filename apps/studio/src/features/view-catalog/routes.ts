import type { StudioView } from 'dev-i18n-studio'

export function pathname(path: string) {
  return path.split(/[?#]/)[0] ?? ''
}

export function groupRoutes(views: StudioView[], depth = 0) {
  const groups = new Map<string, StudioView[]>()
  for (const view of views) {
    const segments = pathname(view.path).split('/').filter(Boolean)
    const prefix = segments[depth] ? '/' + segments.slice(0, depth + 1).join('/') : ''
    const group = groups.get(prefix)
    if (group) group.push(view)
    else groups.set(prefix, [view])
  }
  return groups
}
