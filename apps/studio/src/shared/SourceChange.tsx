import { useMessageDiff } from './MessageDiff'
import type { SourceChange } from './metadata'

export function SourceComparison({ change }: { change: SourceChange }) {
  const { before, after, locale, previousLocale } = change
  const diff = useMessageDiff(before ?? '', after ?? '', locale)
  return (
    <div className="source-change">
      <strong>Previous · {previousLocale ?? locale}</strong>
      <div dir="auto" lang={previousLocale ?? locale}>
        {before === null ? 'Missing source' : before.trim() ? diff.before : 'Blank source'}
      </div>
      <strong>Current · {locale}</strong>
      <div dir="auto" lang={locale}>
        {after === null ? 'Missing source' : after.trim() ? diff.after : 'Blank source'}
      </div>
      {before !== after && before?.trim() && after?.trim() ? diff.legend : null}
    </div>
  )
}
