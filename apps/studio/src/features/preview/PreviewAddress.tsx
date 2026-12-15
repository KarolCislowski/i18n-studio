import { ArrowRight, Globe, History, FileText } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { project } from '../../shared/project'
import { addressRoute } from './route'
import { suggestRoutes } from './suggestRoutes'
import './address.css'

type Props = {
  route: string
  recent: string[]
  detached: boolean
  onNavigate: (path: string) => void
}

export function PreviewAddress({ route, recent, detached, onNavigate }: Props) {
  const [draft, setDraft] = useState(route)
  const [invalid, setInvalid] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const errorId = useId()
  const listId = useId()
  const list = useRef<HTMLUListElement>(null)
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(-1)
  const options = query === null || detached ? [] : suggestRoutes(project.views, recent, query)
  const expanded = options.length > 0

  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function show(value: string | null) {
    setQuery(value)
    setActive(-1)
    if (list.current) list.current.scrollTop = 0
  }
  function navigate(value: string) {
    if (detached) return
    const path = addressRoute(value, project.appOrigin)
    if (!path) {
      input.current?.focus()
      show(null)
      setInvalid(true)
      return
    }
    onNavigate(path)
  }
  function cancel() {
    show(null)
    setDraft(route)
    setInvalid(false)
  }
  return (
    <form
      className="preview-address"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) cancel()
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.key !== 'Escape') return
        event.stopPropagation()
        cancel()
        input.current?.blur()
      }}
      onSubmit={(event) => {
        event.preventDefault()
        navigate(draft)
      }}
    >
      <div>
        <Globe aria-hidden="true" />
        <input
          role="combobox"
          aria-label="Preview address"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? listId : undefined}
          aria-activedescendant={options[active] ? listId + '-' + active : undefined}
          ref={input}
          value={draft}
          readOnly={detached}
          aria-invalid={invalid}
          aria-describedby={invalid ? errorId : undefined}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="url"
          enterKeyHint="go"
          onFocus={(event) => {
            event.currentTarget.select()
            show('')
          }}
          onBlur={() => show(null)}
          onKeyDown={(event) => {
            if (!expanded || event.nativeEvent.isComposing) return
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              setActive(
                event.key === 'ArrowDown'
                  ? (active + 1) % options.length
                  : active <= 0
                    ? options.length - 1
                    : active - 1,
              )
            } else if (event.key === 'Enter' && options[active]) {
              event.preventDefault()
              navigate(options[active].path)
            }
          }}
          onChange={(event) => {
            setDraft(event.target.value)
            show(event.target.value)
            setInvalid(false)
          }}
        />
        {!detached && (
          <button
            type="submit"
            aria-label="Go to address"
            title="Go to address"
            onMouseDown={(event) => event.preventDefault()}
          >
            <ArrowRight />
          </button>
        )}
      </div>
      {expanded && (
        <ul
          className="address-suggestions"
          role="listbox"
          aria-label="Address suggestions"
          ref={list}
          id={listId}
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map(({ path, name, recent }, index) => (
            <li
              key={path}
              role="option"
              aria-selected={index === active}
              id={listId + '-' + index}
              onClick={() => navigate(path)}
            >
              {recent ? <History aria-label="Recent" /> : <FileText aria-label="View" />}
              <span>
                {name && <strong>{name}</strong>}
                <code>{path}</code>
              </span>
            </li>
          ))}
        </ul>
      )}
      {invalid && (
        <span role="alert" id={errorId}>
          Enter a path starting with / or a URL on {project.appOrigin}.
        </span>
      )}
    </form>
  )
}
