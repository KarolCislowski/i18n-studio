import { useEffect, useState } from 'react'
import { keyUsage, type CatalogRow } from '../../shared/catalog'
import { MemoryMatch } from './TranslationMemory'

type Props = {
  ideas: string[]
  current: string
  matches: CatalogRow[]
  drafts: CatalogRow['values']
  codes: string[]
  locale: string
  visible: string[]
  chooseKey: (key: string) => void
  copyTranslations: (values: CatalogRow['values']) => void
}
export function SuggestedKeys({
  ideas,
  current,
  matches,
  drafts,
  codes,
  locale,
  visible,
  chooseKey,
  copyTranslations,
}: Props) {
  const [usage, setUsage] = useState(false)
  const [report, setReport] = useState<Awaited<ReturnType<typeof keyUsage>>>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!usage || report) return
    const controller = new AbortController()
    keyUsage(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setReport(result)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => controller.abort()
  }, [usage, report])
  return (
    <section aria-label="Suggestions for this component" className="translation-memory key-ideas">
      <h3>Suggested keys</h3>
      {matches.length > 0 && (
        <div className="memory-actions">
          <button
            type="button"
            onClick={() => {
              setFailed(false)
              setUsage(!usage)
            }}
            aria-expanded={usage}
          >
            {usage ? 'Hide usage' : 'Show usage'}
          </button>
        </div>
      )}
      {matches.map((row) => (
        <MemoryMatch
          key={row.key}
          row={row}
          drafts={drafts}
          codes={codes}
          locale={locale}
          score={1}
          visible={visible.includes(row.key)}
          usage={usage ? report : undefined}
          onReuse={chooseKey}
          onCopy={copyTranslations}
        />
      ))}
      {usage && matches.length > 0 && !report && (
        <p role="status">
          {failed ? 'Could not scan references. Hide usage and try again.' : 'Scanning references…'}
        </p>
      )}
      {usage && report && (report.skipped > 0 || report.dynamic.length > 0) && (
        <small>Only direct references are counted. Some entries are dynamic or were skipped.</small>
      )}
      {ideas.length > 0 && (
        <>
          <small>New key based on the source and view</small>
          <div className="memory-actions">
            {ideas.map((idea) => (
              <button
                type="button"
                aria-pressed={idea === current}
                key={idea}
                onClick={() => chooseKey(idea)}
              >
                <code>{idea}</code>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
