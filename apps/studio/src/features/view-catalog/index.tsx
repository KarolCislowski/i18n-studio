import { FavoriteRow } from '../activity'
import { ChevronDown, ChevronRight, FileText, Search } from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { StudioView } from 'dev-i18n-studio'
import { groupRoutes, pathname } from './routes'
import './routes.css'

type Routes = {
  views: StudioView[]
  current: string
  onOpen: (path: string) => void
}

function Links({ views, current, onOpen, showPath }: Routes & { showPath: boolean }) {
  return views.map(({ name, path }) => (
    <FavoriteRow key={path} view={path}>
      <button
        className="view"
        title={path}
        aria-label={name}
        aria-current={current === path ? 'page' : undefined}
        onClick={() => onOpen(path)}
      >
        <FileText />
        <span>
          {name}
          {showPath && name !== path && <small>{path}</small>}
        </span>
      </button>
    </FavoriteRow>
  ))
}

function Branch({ prefix, depth, ...routes }: Routes & { prefix: string; depth: number }) {
  const path = pathname(routes.current)
  const active = path === prefix || path.startsWith(prefix + '/')
  const [expanded, setExpanded] = useState(active)
  useLayoutEffect(() => {
    if (active) setExpanded(true)
  }, [active, routes.current])
  const Icon = expanded ? ChevronDown : ChevronRight
  return (
    <>
      <button
        className="route-group"
        aria-label={prefix}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon />
        <span>{prefix.slice(prefix.lastIndexOf('/'))}</span>
        <small>{routes.views.length}</small>
      </button>
      {expanded && (
        <div className="route-children">
          <Branches {...routes} depth={depth + 1} />
        </div>
      )}
    </>
  )
}

function Branches({ depth = 0, ...routes }: Routes & { depth?: number }) {
  return Array.from(groupRoutes(routes.views, depth), ([prefix, views]) =>
    prefix && views.length > 1 ? (
      <Branch key={prefix} {...routes} views={views} prefix={prefix} depth={depth} />
    ) : (
      <Links key={prefix} {...routes} views={views} showPath />
    ),
  )
}

export default function ViewCatalog({ children, ...routes }: Routes & { children?: ReactNode }) {
  const { views, current } = routes
  const large = views.length > 8
  const [filter, setFilter] = useState('')
  const query = filter.trim().toLowerCase()
  const matches = query
    ? views.filter(
        ({ name, path }) =>
          name.toLowerCase().includes(query) || path.toLowerCase().includes(query),
      )
    : views
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const box = list.current
    if (!box) return
    if (query) {
      box.scrollTop = 0
      return
    }
    const selected = box.querySelector('[aria-current="page"]')
    if (!selected) return
    const { top, bottom } = box.getBoundingClientRect()
    const row = selected.getBoundingClientRect()
    if (row.top < top) box.scrollTop += row.top - top
    else if (row.bottom > bottom) box.scrollTop += row.bottom - bottom
  }, [current, query])
  return (
    <nav aria-label="View catalog">
      {views.length > 0 && (
        <>
          <h2>Views{large && <span>{matches.length}</span>}</h2>
          {large && (
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Filter views"
                placeholder="Filter by name or path"
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            </label>
          )}
          <div ref={list} className="preview-routes" role="region" aria-label="Preview routes">
            {large && !query ? (
              <Branches {...routes} />
            ) : (
              <Links {...routes} views={matches} showPath={large} />
            )}
            {!matches.length && <p role="status">No matching views</p>}
          </div>
        </>
      )}
      {children}
    </nav>
  )
}
