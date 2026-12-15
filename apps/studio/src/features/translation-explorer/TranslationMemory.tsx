import { useMemo } from 'react'
import { Copy, Link2 } from 'lucide-react'
import { readInterpolation, translationMemory } from '@i18n-studio/core'
import type { CatalogRow } from '../../shared/catalog'
import { languageName } from '../../shared/languages'
import './translation-memory.css'

type Props = {
  rows: CatalogRow[]
  drafts: CatalogRow['values']
  source: CatalogRow['values'] | undefined
  codes: string[]
  target: string
  onCopy: (values: CatalogRow['values']) => void
  onReuse: ((key: string) => void) | undefined
}

export function TranslationMemory({ rows, drafts, source, codes, target, onCopy, onReuse }: Props) {
  const search = useMemo(() => translationMemory(rows), [rows])
  function actions(values: CatalogRow['values']) {
    const additions = Object.fromEntries(
      Object.entries(values).filter(
        ([code, text]) => codes.includes(code) && !drafts[code]?.trim() && text.trim(),
      ),
    )
    const canReuse =
      !!onReuse &&
      Object.values(values).every(
        (value) => value.trim() && readInterpolation(value)?.variables.length === 0,
      ) &&
      Object.entries(drafts).every(([code, text]) => !text.trim() || Object.hasOwn(values, code))
    return { additions, canCopy: Object.keys(additions).length > 0, canReuse }
  }
  const matches = search({ ...source, ...drafts }, target, ({ values }) => {
    const { canCopy, canReuse } = actions(values)
    return canCopy || canReuse
  })
  if (!matches.length) return null
  const suggestions = matches.map(({ key, score, locale, values }) => {
    const { additions, canCopy, canReuse } = actions(values)
    return (
      <div key={key} role="group" aria-label={key} className="memory-match">
        <div className="memory-heading">
          <code>{key}</code>
          <span>
            {languageName(locale)} ·{' '}
            {score === 1 ? 'Exact match' : Math.round(score * 100) + '% similar'}
          </span>
        </div>
        {Object.entries(values).map(([code, text]) => (
          <div key={code} className="memory-value">
            <strong>{languageName(code)}</strong> <bdi lang={code}>{text}</bdi>
          </div>
        ))}
        <div className="memory-actions">
          {canCopy && (
            <button type="button" onClick={() => onCopy(additions)}>
              <Copy />
              Copy translations
            </button>
          )}
          {canReuse && onReuse && (
            <button type="button" onClick={() => onReuse(key)}>
              <Link2 />
              Reuse key
            </button>
          )}
        </div>
      </div>
    )
  })

  return (
    <div role="region" aria-label="Translation memory" className="translation-memory">
      <h3>Translation memory</h3>
      <div>
        Copy fills only blank fields.
        {onReuse ? ' Reuse links the component to an existing key.' : ''}
      </div>
      {suggestions}
    </div>
  )
}
