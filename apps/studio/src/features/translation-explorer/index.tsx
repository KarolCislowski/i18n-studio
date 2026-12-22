import { FavoriteRow } from '../activity'
import { diagnose } from '@i18n-studio/core'
import { Diagnostics } from './Diagnostics'
import { ListChecks, KeyRound, Plus, RefreshCw, Search } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { catalogOnly } from '../../shared/project'
import { locales } from '../../shared/languages'
import type { CatalogRow } from '../../shared/catalog'
import { buildTree, type Branch } from './tree'
import './explorer.css'
export { HardcodedText } from './HardcodedText'
export { useExplorer } from './useExplorer'
export { CreateDialog } from './CreateDialog'

type Props = {
  rows: CatalogRow[]
  visible: string[]
  selected: string | undefined
  error: string
  onRefresh: () => void
  onAdd: () => void
  onSelect: (row: CatalogRow, locale?: string) => void
}

export default function TranslationExplorer({
  rows,
  visible,
  selected,
  error,
  onRefresh,
  onAdd,
  onSelect,
}: Props) {
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState(catalogOnly ? 'All' : 'View')
  const [diagnostics, setDiagnostics] = useState(false)
  const issues = useMemo(
    () => rows.flatMap((row) => diagnose(row.values, locales).map((issue) => ({ ...issue, row }))),
    [rows],
  )
  const entries = new Map(rows.map((row) => [row.key, row]))
  const missing = new Map<string, string[]>()
  for (const row of rows) {
    const absent = locales.filter((locale) => !Object.hasOwn(row.values, locale))
    if (absent.length) missing.set(row.key, absent)
  }
  const keys =
    scope === 'View'
      ? visible
      : scope === 'Missing'
        ? [...missing.keys()]
        : [...new Set([...entries.keys(), ...visible])]
  const matches = keys.filter((key) => key.toLowerCase().includes(query.trim().toLowerCase()))
  function renderBranch(branch: Branch): ReactNode {
    return [...branch.children].map(([name, node]) => {
      const key = node.key
      const absent = key && missing.get(key)
      return (
        <div key={name}>
          {node.children.size > 0 && (
            <details open>
              <summary>{name}</summary>
              <div className="children">{renderBranch(node)}</div>
            </details>
          )}
          {key && (
            <FavoriteRow keyName={key}>
              <button
                aria-label={key}
                className="key"
                aria-pressed={selected === key}
                title={key}
                onClick={() => onSelect(entries.get(key) ?? { key, values: {} })}
              >
                <KeyRound />
                <span>{name}</span>
                {absent && (
                  <small title={'Missing ' + absent.join(', ')}>
                    {absent.join(', ').toUpperCase()}
                  </small>
                )}
              </button>
            </FavoriteRow>
          )}
        </div>
      )
    })
  }
  return (
    <div className="keys">
      <h2>
        Translations <span>{matches.length}</span>
        <button aria-label="Refresh translations" title="Refresh translations" onClick={onRefresh}>
          <RefreshCw />
        </button>
      </h2>
      <label className="search">
        <Search />
        <input
          type="search"
          aria-label="Search keys"
          placeholder="Search keys"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="scopes">
        {['All', 'View', 'Missing'].map((name, index) =>
          catalogOnly && name === 'View' ? null : (
            <button
              key={name}
              aria-label={
                ['All keys', 'Current view', 'Missing ' + missing.size + ' translations'][index]
              }
              aria-pressed={!diagnostics && scope === name}
              onClick={() => {
                setScope(name)
                setDiagnostics(false)
              }}
            >
              {name}
              {name === 'Missing' ? ' ' + missing.size : ''}
            </button>
          ),
        )}
      </div>
      <button
        className="diagnostic-toggle"
        aria-pressed={diagnostics}
        onClick={() => setDiagnostics(!diagnostics)}
      >
        <ListChecks />
        Diagnostics <strong>{issues.length}</strong>
      </button>
      {error && <p role="alert">{error}</p>}
      {diagnostics ? (
        !error && (
          <Diagnostics issues={issues} query={query} selected={selected} onSelect={onSelect} />
        )
      ) : (
        <>
          <div className="tree" key={scope + query}>
            {renderBranch(buildTree(matches))}
          </div>
          {!matches.length && !error && (
            <p>
              {query
                ? 'No matching keys'
                : scope === 'Missing'
                  ? 'No missing translations'
                  : 'No keys detected'}
            </p>
          )}
        </>
      )}
      <button className="add-key" onClick={onAdd}>
        <Plus />
        Add key
      </button>
    </div>
  )
}
