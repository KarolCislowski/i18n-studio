type PreviewHistory = {
  route: string
  back?: () => PreviewHistory
  forward?: () => PreviewHistory
  visit: (route: string, kind?: unknown) => PreviewHistory
}

export function createHistory(route: string): PreviewHistory {
  return atRoute([], route, [])
}

function atRoute(past: string[], route: string, future: string[]): PreviewHistory {
  const previous = past.at(-1)
  const next = future[0]
  const history: PreviewHistory = {
    route,
    visit(path, kind) {
      if (path === route) return history
      if (kind === 'replace') return atRoute(past, path, future)
      if (kind === 'traverse') {
        if (path === previous && history.back) return history.back()
        if (path === next && history.forward) return history.forward()
      }
      return atRoute([...past, route], path, [])
    },
  }
  if (previous !== undefined)
    history.back = () => atRoute(past.slice(0, -1), previous, [route, ...future])
  if (next !== undefined) history.forward = () => atRoute([...past, route], next, future.slice(1))
  return history
}
