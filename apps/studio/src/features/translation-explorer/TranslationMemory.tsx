import { useMemo } from 'react'
import { Copy, Link2 } from 'lucide-react'
import { translationMemory } from '@i18n-studio/core'
import type { CatalogRow, keyUsage } from '../../shared/catalog'
import { languageName } from '../../shared/languages'
import './translation-memory.css'

type Props = {
  rows: CatalogRow[]
  drafts: CatalogRow['values']
  source: CatalogRow['values'] | undefined
  codes: string[]
  target: string
  onCopy: (values: CatalogRow['values']) => void
  exclude: CatalogRow[]
}

export function MemoryMatch({
  row,
  drafts,
  codes,
  onCopy,
  onReuse,
  visible,
  usage,
  locale,
  score,
}: Pick<Props, 'codes' | 'drafts' | 'onCopy'> & {
  row: CatalogRow
  onReuse?: (key: string) => void
  visible?: boolean
  usage?: Awaited<ReturnType<typeof keyUsage>> | undefined
  locale: string
  score: number
}) {
  const { key, values } = row
  const uses = usage?.keys.find((item) => item.key === key)?.uses
  const additions = Object.fromEntries(
    Object.entries(values).filter(
      ([code, text]) => codes.includes(code) && !drafts[code]?.trim() && text.trim(),
    ),
  )
  return (
    <div key={key} role="group" aria-label={key} className="memory-match">
      <div className="memory-heading">
        <code>{key}</code>
        <span>
          {visible && 'In this view · '}
          {languageName(locale)} ·{' '}
          {score === 1 ? 'Exact match' : Math.round(score * 100) + '% similar'}
        </span>
      </div>
      {Object.entries(values).map(([code, text]) => (
        <div key={code} className="memory-value">
          <strong>{languageName(code)}</strong> <bdi lang={code}>{text}</bdi>
        </div>
      ))}
      {uses && (
        <div className="memory-uses">
          <strong>
            {uses.length} direct {uses.length === 1 ? 'reference' : 'references'}
          </strong>
          {uses.slice(0, 3).map((use) => (
            <div key={use.path + ':' + use.line + ':' + use.column}>
              {[use.component, use.role, use.path + ':' + use.line].filter(Boolean).join(' · ')}
            </div>
          ))}
          {uses.length > 3 && <small>See Key usage for all references.</small>}
        </div>
      )}
      <div className="memory-actions">
        {Object.keys(additions).length > 0 && (
          <button type="button" onClick={() => onCopy(additions)}>
            <Copy />
            Copy translations
          </button>
        )}
        {onReuse && (
          <button type="button" onClick={() => onReuse(key)}>
            <Link2 />
            Reuse key
          </button>
        )}
      </div>
    </div>
  )
}

export function TranslationMemory({ rows, drafts, source, codes, target, onCopy, exclude }: Props) {
  const search = useMemo(() => translationMemory(rows), [rows])
  const matches = search(
    { ...source, ...drafts },
    target,
    ({ key, values }) =>
      !exclude.some((row) => row.key === key) &&
      Object.entries(values).some(
        ([code, text]) => codes.includes(code) && !drafts[code]?.trim() && text.trim(),
      ),
  )
  if (!matches.length) return null
  const suggestions = matches.map((row) => (
    <MemoryMatch
      key={row.key}
      row={row}
      drafts={drafts}
      codes={codes}
      onCopy={onCopy}
      locale={row.locale}
      score={row.score}
    />
  ))

  return (
    <div role="region" aria-label="Translation memory" className="translation-memory">
      <h3>Translation memory</h3>
      <div>Copy fills only blank fields.</div>
      {suggestions}
    </div>
  )
}
