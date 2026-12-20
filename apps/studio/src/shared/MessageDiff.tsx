import { diffMessage, type DiffPart } from '@i18n-studio/core'
import { useMemo } from 'react'
import './diff.css'

function highlight(parts: DiffPart[], Change: 'ins' | 'del') {
  return parts.map(({ text, changed }, index) =>
    changed ? <Change key={index}>{text}</Change> : text,
  )
}

export function useMessageDiff(before: string, after: string, locale: string) {
  return useMemo(() => {
    const parts = diffMessage(before, after, locale)
    const changed =
      parts.before.some((part) => part.changed) || parts.after.some((part) => part.changed)
    return {
      before: highlight(parts.before, 'del'),
      after: highlight(parts.after, 'ins'),
      legend: (
        <div className="diff-legend">
          {changed ? (
            <>
              <span className="removed">Removed</span>
              <span className="added">Added</span>
            </>
          ) : before === after ? (
            'Identical versions'
          ) : (
            'Only form order or spacing changed'
          )}
        </div>
      ),
    }
  }, [before, after, locale])
}
