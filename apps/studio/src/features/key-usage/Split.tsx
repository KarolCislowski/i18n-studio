import { useState } from 'react'
import type { ScannedUse, UsageReport } from '../../../server/keyUsage/report'
import type { SplitSelection } from '../../../server/keyUsage/split'
import { ResultPages } from '../../shared/ResultPages'

type Props = {
  row: UsageReport['keys'][number]
  cancel: () => void
  review: (target: string, split: SplitSelection) => void
}

export function UsageLocation({ use }: { use: ScannedUse }) {
  return (
    <span>
      <strong>{[use.component ?? 'Module', use.role, use.call].filter(Boolean).join(' · ')}</strong>
      <code>
        {use.path}:{use.line}:{use.column}
      </code>
    </span>
  )
}

export function Split({ row, cancel, review }: Props) {
  const [target, setTarget] = useState('')
  const [query, filter] = useState('')
  const [selection, select] = useState(new Set<number>())
  const search = query.trim().toLowerCase()
  const items = row.uses
    .map((use, index) => ({ use, index }))
    .filter(({ use }) =>
      [use.path, use.component, use.call, use.role].some((value) =>
        value?.toLowerCase().includes(search),
      ),
    )
  const all = selection.size === row.uses.length
  return (
    <>
      <p>
        Select the calls that should use a separate translation. Leave at least one on the original
        key.
      </p>
      <label>
        New key
        <input
          value={target}
          placeholder="Enter the full key"
          onChange={(event) => setTarget(event.target.value)}
        />
      </label>
      <label>
        Filter usages
        <input
          type="search"
          value={query}
          placeholder="Component, role, path or call"
          onChange={(event) => filter(event.target.value)}
        />
      </label>
      <div className="repeat-list split-list">
        {!items.length && <p>No matching usages.</p>}
        <ResultPages key={query} rows={items} label="usages">
          {({ use, index }) => (
            <label key={index}>
              <input
                type="checkbox"
                checked={selection.has(index)}
                onChange={(event) => {
                  const next = new Set(selection)
                  if (event.target.checked) next.add(index)
                  else next.delete(index)
                  select(next)
                }}
              />
              <UsageLocation use={use} />
            </label>
          )}
        </ResultPages>
      </div>
      <strong>
        {selection.size} of {row.uses.length} selected
      </strong>
      {all && <p>Use a move to change every reference.</p>}
      <p>
        Studio copies the available translations. The original key keeps its context and review
        status.
      </p>
      <div className="repeat-actions">
        <button onClick={cancel}>Cancel split</button>
        <button
          className="primary"
          disabled={!selection.size || all || !target.trim() || target === row.key}
          onClick={() => review(target, { revision: row.revision, indices: [...selection] })}
        >
          Review split
        </button>
      </div>
    </>
  )
}
