import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { handbookOrigin } from '../../shared/HelpLink'
import { BookOpen, FileText, KeyRound, Search, Zap, X } from 'lucide-react'
import type { StudioView } from 'dev-i18n-studio'
import type { CatalogRow } from '../../shared/catalog'
import { useModalDialog } from '../../shared/useModalDialog'
import './palette.css'

type Action = { label: string; run: () => void }
type Props = {
  actions: Action[]
  views: StudioView[]
  rows: CatalogRow[]
  openView: (path: string) => void
  edit: (row: CatalogRow) => void
}

export default function CommandPalette(props: Props) {
  const hint = navigator.platform.startsWith('Mac') ? '⌘ K' : 'Ctrl K'
  const [open, setOpen] = useState(false)
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.key.toLowerCase() !== 'k' ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        event.shiftKey ||
        event.isComposing ||
        event.repeat ||
        event.defaultPrevented
      )
        return
      const target = event.target
      if (
        document.querySelector('dialog:modal') ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest('input,textarea,select,[role="textbox"]')))
      )
        return
      event.preventDefault()
      setOpen(true)
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <>
      <button
        className="palette-trigger"
        aria-label={`${hint} Command palette`}
        aria-keyshortcuts="Control+k Meta+k"
        title="Command palette (Ctrl / ⌘ K)"
        onClick={() => setOpen(true)}
      >
        <Search />
        <kbd>{hint}</kbd>
      </button>
      {open && <PaletteDialog {...props} close={() => setOpen(false)} />}
    </>
  )
}

declare const __HANDBOOK__: { title: string; path: string; group: string; keywords?: string }[]
const icons = { Guide: BookOpen, Action: Zap, View: FileText, Key: KeyRound }
type Result = Action & { kind: keyof typeof icons; path?: string }

function results({ actions, views, rows, openView, edit }: Props, query: string) {
  const origin = handbookOrigin()
  const guidesOnly = origin && query.trimStart().startsWith('?')
  const words = (guidesOnly ? query.trimStart().slice(1) : query).trim().toLowerCase().split(/\s+/)
  function matches(text: string) {
    const lower = text.toLowerCase()
    return words.every((word) => lower.includes(word))
  }
  const items: Result[] = []
  if (!guidesOnly) {
    for (const action of actions)
      if (matches(action.label)) items.push({ ...action, kind: 'Action' })
    for (const { name, path } of views)
      if (matches(name + ' ' + path))
        items.push({ kind: 'View', label: name, path, run: () => openView(path) })
    for (const row of rows)
      if (matches(row.key)) items.push({ kind: 'Key', label: row.key, run: () => edit(row) })
  }
  if (origin && query.trim()) {
    for (const { title, path, group, keywords } of __HANDBOOK__) {
      if (matches([title, group, keywords, path].join(' ')))
        items.push({
          kind: 'Guide',
          label: title,
          path: group + ' · Opens in a new tab',
          run: () => window.open(origin + path, '_blank', 'noopener,noreferrer'),
        })
    }
  }
  return items
}

const batch = 40
function PaletteDialog(props: Props & { close: () => void }) {
  const dialog = useModalDialog('input')
  const [query, setQuery] = useState('')
  const [index, select] = useState(0)
  const [limit, expand] = useState(batch)
  const items = useMemo(() => results(props, query), [props, query])
  const active = Math.min(index, items.length - 1)
  const current = useRef<HTMLLIElement>(null)
  useLayoutEffect(() => {
    current.current?.scrollIntoView({ block: 'nearest' })
  }, [active, query])
  function choose(item: Result) {
    props.close()
    item.run()
  }
  return (
    <dialog
      className="command-palette"
      ref={dialog}
      aria-label="Command palette"
      onCancel={props.close}
    >
      <div className="palette-search">
        <Search />
        <input
          role="combobox"
          aria-label="Search commands"
          placeholder={
            handbookOrigin()
              ? 'Search views, keys and actions · ? for guides'
              : 'Search views, keys and actions'
          }
          aria-expanded="true"
          aria-controls="palette-results"
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? 'command-' + active : undefined}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            select(0)
            expand(batch)
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || active < 0) return
            if (event.key === 'Enter') {
              event.preventDefault()
              const item = items[active]
              if (item) choose(item)
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              const next = Math.max(
                0,
                Math.min(items.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1)),
              )
              if (next >= limit) expand(limit + batch)
              select(next)
            }
          }}
        />
        <button aria-label="Close command palette" onClick={props.close}>
          <X />
        </button>
      </div>
      <ul
        role="listbox"
        aria-label="Commands"
        id="palette-results"
        onScroll={(event) => {
          const list = event.currentTarget
          if (limit < items.length && list.scrollTop + list.clientHeight >= list.scrollHeight - 60)
            expand(limit + batch)
        }}
      >
        {items.slice(0, limit).map((item, i) => {
          const { kind, label, path } = item
          const Icon = icons[kind]
          return (
            <li
              key={i}
              id={'command-' + i}
              role="option"
              aria-selected={active === i}
              aria-setsize={items.length}
              aria-posinset={i + 1}
              ref={i === active ? current : null}
              onClick={() => choose(item)}
            >
              <Icon />
              <span>
                {label}
                {path && <small>{path}</small>}
              </span>
              <small>{kind}</small>
            </li>
          )
        })}
      </ul>
      <div className="palette-footer">
        <span role="status">
          {items.length
            ? items.length === 1
              ? '1 result'
              : items.length + ' results'
            : 'No matches'}
        </span>
        <span>↑ ↓ Navigate · Enter Open · Esc Close</span>
      </div>
    </dialog>
  )
}
