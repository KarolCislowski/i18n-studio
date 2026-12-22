import { useCallback, useEffect, useMemo, useState } from 'react'
import type { project as studioProject } from '../../shared/project'
import type { CatalogRow } from '../../shared/catalog'

function activityScope(project: typeof studioProject, catalogOnly: boolean) {
  const scope = project.activity?.scope
  const storageKey = 'i18n-studio.activity.' + (catalogOnly ? 'setup.' : '') + scope
  const views = new Map<string, (typeof project.views)[number]>()
  if (!catalogOnly)
    project.views.forEach((view, index) => {
      const id = project.activity?.views[index]
      if (id) views.set('view:' + id, view)
    })
  const paths = new Map([...views].map(([id, view]) => [view.path, id]))
  return { views, paths, scope, storageKey, locales: Object.keys(project.languages) }
}
const maxRecent = 10
type State = {
  pins: string[]
  recentViews: string[]
  recentKeys: string[]
  editedKeys: string[]
  language: string
}
const empty: State = { pins: [], recentViews: [], recentKeys: [], editedKeys: [], language: '' }

function read({ scope, storageKey, views, locales }: ReturnType<typeof activityScope>): State {
  if (!scope) return empty
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (!data) return empty
    function list(value: unknown) {
      if (!Array.isArray(value)) return []
      return [...new Set(value.filter((id): id is string => typeof id === 'string'))]
    }
    return {
      pins: list(data.pins),
      recentViews: list(data.recentViews)
        .filter((id) => views.has(id))
        .slice(0, maxRecent),
      recentKeys: list(data.recentKeys)
        .filter((id) => id.startsWith('key:'))
        .slice(0, maxRecent),
      editedKeys: list(data.editedKeys)
        .filter((id) => id.startsWith('key:'))
        .slice(0, maxRecent),
      language: data.language === 'profile' || locales.includes(data.language) ? data.language : '',
    }
  } catch {
    return empty
  }
}

export function useActivity(
  project: typeof studioProject,
  catalogOnly: boolean,
  rows: CatalogRow[],
  ready: boolean,
) {
  const [config] = useState(() => activityScope(project, catalogOnly))
  const { scope, views, paths, storageKey } = config
  const [state, set] = useState(() => read(config))
  const keys = useMemo(() => new Map(rows.map((row) => ['key:' + row.key, row])), [rows])
  const pins = useMemo(() => new Set(state.pins), [state.pins])
  const initialView = views.get(state.recentViews[0] ?? '')?.path ?? project.views[0].path
  useEffect(() => {
    if (!ready) return
    set((previous) => {
      const pins = previous.pins.filter((id) => views.has(id) || keys.has(id))
      const recentKeys = previous.recentKeys.filter((id) => keys.has(id))
      const editedKeys = previous.editedKeys.filter((id) => keys.has(id))
      if (
        editedKeys.length === previous.editedKeys.length &&
        pins.length === previous.pins.length &&
        recentKeys.length === previous.recentKeys.length
      )
        return previous
      return { ...previous, pins, recentKeys, editedKeys }
    })
  }, [keys, ready, views])
  useEffect(() => {
    if (!scope) return
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
    } catch {
      // Private browsing may restrict storage. Keep the current session usable.
    }
  }, [state, scope, storageKey])
  const remember = useCallback((id: string, edited = false) => {
    const field = edited ? 'editedKeys' : id.startsWith('key:') ? 'recentKeys' : 'recentViews'
    set((previous) =>
      previous[field][0] === id
        ? previous
        : {
            ...previous,
            [field]: [id, ...previous[field].filter((item) => item !== id)].slice(0, maxRecent),
          },
    )
  }, [])
  return {
    state,
    views,
    paths,
    keys,
    pins,
    initialView,
    remember,
    saved: (key: string) => remember('key:' + key, true),
    language: (language: string) => set((previous) => ({ ...previous, language })),
    toggle: (id: string) =>
      set((previous) => ({
        ...previous,
        pins: previous.pins.includes(id)
          ? previous.pins.filter((item) => item !== id)
          : [id, ...previous.pins],
      })),
    clear: () =>
      set((previous) => ({ ...previous, recentViews: [], recentKeys: [], editedKeys: [] })),
  }
}
export type Activity = ReturnType<typeof useActivity>

export function useRecent(
  { remember, keys, paths }: Activity,
  route: string,
  key: string | undefined,
) {
  const viewId = paths.get(route)
  const keyId = key && keys.has('key:' + key) ? 'key:' + key : undefined
  useEffect(() => {
    if (viewId) remember(viewId)
  }, [remember, viewId])
  useEffect(() => {
    if (keyId) remember(keyId)
  }, [remember, keyId])
}
