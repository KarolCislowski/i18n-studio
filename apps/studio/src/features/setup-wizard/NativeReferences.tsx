import { useState } from 'react'
import type { NativeReference } from '../../../server/keyUsage/i18nextReferences'

export function NativeReferences({ references }: { references: NativeReference[] }) {
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(40)
  const search = query.trim().toLowerCase()
  const filtered = references.filter((ref) =>
    [ref.path, ref.component, ref.namespace, ref.key, ref.reason].some((text) =>
      text?.toLowerCase().includes(search),
    ),
  )
  const review = filtered.filter((ref) => ref.reason)
  const resolved = filtered.filter((ref) => !ref.reason)
  function group(title: string, items: NativeReference[]) {
    if (!items.length) return null
    return (
      <>
        <h4>
          {title} ({items.length})
        </h4>
        <ul>
          {items.slice(0, limit).map((ref) => (
            <li key={JSON.stringify([ref.path, ref.line, ref.column, ref.kind])}>
              {ref.reason ?? (
                <>
                  <strong>{ref.namespace}</strong> · <code>{ref.key}</code>
                </>
              )}{' '}
              · {ref.kind}
              {ref.component && ' in ' + ref.component}
              <br />
              <code>
                {ref.path}:{ref.line}:{ref.column}
              </code>
            </li>
          ))}
        </ul>
      </>
    )
  }
  return (
    <section className="resource-preview" aria-label="i18next references">
      <h3>i18next references ({references.length})</h3>
      <p>
        These are source references. Check the runtime namespace and available translations
        separately.
      </p>
      <label>
        Filter references
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setLimit(40)
          }}
        />
      </label>
      {group('Needs review', review)}
      {group('Static references', resolved)}
      {!filtered.length && <p>No matching references.</p>}
      {Math.max(review.length, resolved.length) > limit && (
        <button type="button" onClick={() => setLimit(limit + 40)}>
          Show more references
        </button>
      )}
    </section>
  )
}
