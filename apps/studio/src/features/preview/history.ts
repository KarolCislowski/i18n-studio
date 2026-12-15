type PreviewHistory = {
  route: string
  recent: string[]
  back?: () => PreviewHistory
  forward?: () => PreviewHistory
  visit: (route: string, kind?: unknown) => PreviewHistory
}

export function createHistory(route: string): PreviewHistory {
  return atRoute([], route, [])
}

function atRoute(
  past: string[],
  route: string,
  future: string[],
  recent: string[] = [],
): PreviewHistory {
  function move(before: string[], destination: string, after: string[]) {
    const updated = [route, ...recent.filter((path) => path !== destination)].slice(0, 10)
    return atRoute(before, destination, after, updated)
  }
  const previous = past.at(-1)
  const next = future[0]
  const history: PreviewHistory = {
    route,
    recent,
    visit(path, kind) {
      if (path === route) return history
      if (kind === 'replace')
        return atRoute(
          past,
          path,
          future,
          recent.filter((item) => item !== path),
        )
      if (kind === 'traverse') {
        if (path === previous && history.back) return history.back()
        if (path === next && history.forward) return history.forward()
      }
      return move([...past, route], path, [])
    },
  }
  if (previous !== undefined)
    history.back = () => move(past.slice(0, -1), previous, [route, ...future])
  if (next !== undefined) history.forward = () => move([...past, route], next, future.slice(1))
  return history
}
