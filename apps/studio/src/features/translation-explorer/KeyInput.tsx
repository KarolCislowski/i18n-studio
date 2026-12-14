import { ChevronRight, Folder, KeyRound } from 'lucide-react'
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { CatalogRow } from '../../shared/catalog'
import { buildTree, suggestKeys, type KeySuggestion } from './tree'
import './key-input.css'

type Props = {
  value: string
  onChange: (value: string) => void
  rows: CatalogRow[]
  readOnly: boolean
}

export function KeyInput({ value, onChange, rows, readOnly }: Props) {
  const id = useId()
  const listId = id + '-suggestions'
  const list = useRef<HTMLUListElement>(null)
  const tree = useMemo(() => buildTree(rows.map((row) => row.key)), [rows])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const options = open && !readOnly ? suggestKeys(tree, value) : []
  const expanded = options.length > 0

  useEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function toggle(show: boolean) {
    setOpen(show)
    setActive(-1)
  }
  function choose(option: KeySuggestion) {
    onChange(option.value)
    toggle(option.namespace)
    if (list.current) list.current.scrollTop = 0
  }
  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (readOnly || event.nativeEvent.isComposing) return
    if (event.key === 'Escape' && expanded) {
      event.preventDefault()
      event.stopPropagation()
      toggle(false)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const count = expanded ? options.length : suggestKeys(tree, value).length
      if (!count) return
      event.preventDefault()
      setOpen(true)
      if (event.key === 'ArrowDown') setActive((active + 1) % count)
      else setActive(active <= 0 ? count - 1 : active - 1)
    } else if (event.key === 'Enter' && options[active]) {
      event.preventDefault()
      choose(options[active])
    }
  }

  return (
    <div className="key-input">
      <label htmlFor={id}>Key</label>
      <input
        id={id}
        role={readOnly ? undefined : 'combobox'}
        autoComplete="off"
        spellCheck={false}
        aria-autocomplete={readOnly ? undefined : 'list'}
        aria-expanded={readOnly ? undefined : expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={options[active] ? listId + '-' + active : undefined}
        required
        maxLength={512}
        placeholder="views.cart.empty.title"
        readOnly={readOnly}
        value={value}
        onFocus={() => toggle(true)}
        onClick={() => toggle(true)}
        onBlur={() => toggle(false)}
        onKeyDown={handleKey}
        onChange={(event) => {
          onChange(event.target.value)
          toggle(true)
        }}
      />
      {expanded && (
        <ul
          ref={list}
          role="listbox"
          id={listId}
          aria-label="Suggestions"
          onMouseDown={(event) => event.preventDefault()}
        >
          {options.map((option, index) => (
            <li
              role="option"
              key={option.value}
              id={listId + '-' + index}
              aria-selected={index === active}
              onClick={() => choose(option)}
            >
              {option.namespace ? (
                <Folder aria-label="Namespace" />
              ) : (
                <KeyRound aria-label="Translation" />
              )}
              <span>{option.name}</span>
              {option.namespace && <ChevronRight aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
