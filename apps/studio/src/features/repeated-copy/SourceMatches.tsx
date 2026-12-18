import { useState } from 'react'
import { scannedCandidate } from '../../shared/catalog'
import type { Candidate } from '../../shared/candidate'
import { ResultPages } from '../../shared/ResultPages'
import type { CopyReport } from '../../../server/setup/copyReview'

type Item = CopyReport['items'][number]
export function matchesSource(
  item: Pick<Item, 'binding' | 'canIntroduce' | 'excluded' | 'namespaces' | 'text' | 'plain'>,
  text: string,
) {
  if (!item.binding || item.excluded || !(item.canIntroduce || item.namespaces.length)) return false
  if (item.plain || item.binding.kind === 'plain') return item.text === text
  const { parts, kind } = item.binding
  if (!parts.length || !text.startsWith(parts[0]!) || !text.endsWith(parts.at(-1)!)) return false
  if (kind === 'plural')
    return /^[0-9][0-9\s,.\u2019']*$/.test(text.slice(0, text.length - parts[1]!.length))
  let offset = parts[0]!.length
  for (const part of parts.slice(1, -1)) {
    const next = text.indexOf(part, offset)
    if (next < 0) return false
    offset = next + part.length
  }
  return offset <= text.length - parts.at(-1)!.length
}

export function SourceMatches({
  items,
  text,
  onChoose,
}: {
  items: Item[]
  text: string
  onChoose: (candidate: Candidate) => void
}) {
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const matches = items.filter((item) => matchesSource(item, text))
  if (!matches.length) return null
  async function choose(id: string) {
    wait(true)
    try {
      const candidate = await scannedCandidate(id)
      onChoose({ ...candidate, text })
    } catch {
      fail('Source unavailable. Close this dialog and scan again.')
      wait(false)
    }
  }
  return (
    <div className="source-arguments">
      <strong>Possible source matches</strong>
      <small>
        Check the component and expressions. Matching text alone does not identify a source.
      </small>
      <ResultPages rows={matches} label="source matches">
        {(item) => (
          <button key={item.id} type="button" disabled={busy} onClick={() => choose(item.id)}>
            Use source · {item.path}:{item.line}:{item.column} ·{' '}
            {[
              item.binding?.origin?.name,
              ...(item.binding?.args.map((arg) => arg.expression) ?? []),
            ]
              .filter(Boolean)
              .join(' · ')}
          </button>
        )}
      </ResultPages>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
