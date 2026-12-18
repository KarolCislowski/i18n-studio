type Occurrence = {
  path: string
  occurrence?: string
  excluded: boolean
  canIntroduce?: boolean
  namespaces: string[]
}
type Key = { uses: { path: string }[] }
export type MigrationGroup = 'ready' | 'manual' | 'omitted'

export function migrationGroup(item: Occurrence): MigrationGroup {
  if (item.excluded) return 'omitted'
  return item.canIntroduce || item.namespaces.length ? 'ready' : 'manual'
}

function pageRoute(path: string) {
  const match = /^(?:src\/)?app\/(.*)page\.[jt]sx?$/.exec(path)
  if (!match || (match[1] && !match[1].endsWith('/'))) return
  const segments = match[1]!.split('/').filter((segment) => segment && !/^\(.*\)$/.test(segment))
  if (
    segments.some(
      (segment) => segment.startsWith('@') || segment.startsWith('(') || segment.startsWith('_'),
    )
  )
    return
  return '/' + segments.join('/')
}

function group(id: string, name: string) {
  return { id, name, linked: 0, ready: 0, manual: 0, excluded: 0 }
}
type Group = ReturnType<typeof group>
export type MigrationScope = Group & { percent: number | null }

export function migration(
  items: Occurrence[],
  keys: Key[],
  packages: string[],
  partial: boolean,
  live?: { occurrences: Set<string>; keys: string[] },
) {
  const total = group('all', 'Entire project')
  const preview = live
    ? { ...group('preview', 'Current preview'), linked: new Set(live.keys).size, percent: null }
    : undefined
  const visible = (item: Occurrence) =>
    !!item.occurrence && !!live?.occurrences.has(item.occurrence)
  const app = group('app', 'Application')
  const workspaces = packages
    .map((path) => group('@workspace/' + path + '/', path))
    .sort((a, b) => b.id.length - a.id.length)
  const pages = new Map<string, Group>()
  const index = new Map<string, Group[]>()
  function scopes(path: string) {
    const cached = index.get(path)
    if (cached) return cached
    const result = [total]
    if (path.startsWith('@workspace/')) {
      const workspace = workspaces.find((w) => path.startsWith(w.id))
      if (workspace) result.push(workspace)
    } else {
      result.push(app)
      const route = pageRoute(path)
      if (route) {
        if (!pages.has(route)) pages.set(route, group(route, route))
        result.push(pages.get(route)!)
      }
    }
    index.set(path, result)
    return result
  }
  for (const item of items) {
    const kind = migrationGroup(item)
    const bucket = kind === 'omitted' ? 'excluded' : kind
    for (const scope of scopes(item.path)) scope[bucket]++
    if (preview && visible(item)) preview[bucket]++
  }
  for (const { uses } of keys)
    for (const use of uses) for (const scope of scopes(use.path)) scope.linked++
  function summarize(scope: Group): MigrationScope {
    const count = scope.linked + scope.ready + scope.manual
    return {
      ...scope,
      percent: partial || !count ? null : Math.floor((100 * scope.linked) / count),
    }
  }
  const ordered = (list: Group[]) =>
    list.sort((a, b) => a.name.localeCompare(b.name)).map(summarize)
  const summary = summarize(total)
  const workspaceRows = [summarize(app), ...ordered(workspaces)]
  const pageRows = ordered([...pages.values()])
  const all = [summary, ...workspaceRows, ...pageRows]
  if (preview) all.push(preview)
  return {
    preview,
    total: summary,
    find: (id: string) => all.find((row) => row.id === id) ?? summary,
    workspaces: workspaceRows,
    pages: pageRows,
    contains: (id: string, item: Occurrence) =>
      id === 'preview' ? visible(item) : scopes(item.path).some((scope) => scope.id === id),
  }
}
