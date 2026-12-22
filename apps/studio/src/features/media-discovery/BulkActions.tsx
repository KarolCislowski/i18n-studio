import type { Choice, Report, Item } from './SourceList'
type Props = {
  report: Report
  selected: Choice[]
  variants: Map<string, { key: string; locale: string }>
  defaults: (item: Item) => Choice
  update: (value: Map<string, Choice>) => void
  exclude: () => void
  excluded: string[]
}
export function BulkActions({
  report,
  selected,
  variants,
  defaults,
  update,
  exclude,
  excluded,
}: Props) {
  const suggested = report.items.filter(
    (item) => variants.has(item.source) && !excluded.includes(item.source),
  )
  const first = selected[0]
  const types = new Map(report.items.map((item) => [item.source, item.type]))
  const group =
    first &&
    selected.length > 1 &&
    selected.every((choice) => types.get(choice.source) === types.get(first.source))
  function apply(change: (item: Choice) => Choice) {
    update(new Map(selected.map((choice) => [choice.source, change(choice)])))
  }
  return (
    <>
      <div className="discovery-counts">
        {Object.entries({
          image: 'Images',
          video: 'Videos',
          audio: 'Audio',
          document: 'Documents',
          subtitles: 'Subtitles',
        }).map(([type, label]) => (
          <span key={type}>
            {label} · {report.items.filter((item) => item.type === type).length}
          </span>
        ))}
      </div>
      <div className="discovery-actions">
        {suggested.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const next = new Map(selected.map((choice) => [choice.source, choice]))
              for (const item of suggested)
                if (!next.has(item.source)) next.set(item.source, defaults(item))
              update(next)
            }}
          >
            Select suggested groups
          </button>
        )}
        <select
          aria-label="Assign source language"
          value=""
          disabled={!selected.length}
          onChange={(event) => apply((item) => ({ ...item, locale: event.target.value }))}
        >
          <option value="" disabled>
            Assign source language
          </option>
          {report.locales.map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={!group}
          onClick={() => {
            if (first) apply((item) => ({ ...item, key: first.key }))
          }}
        >
          Group as language variants
        </button>
        <button type="button" disabled={!selected.length} onClick={exclude}>
          Exclude from discovery
        </button>
      </div>
      {group && (
        <small>
          Grouping uses the first selected key. Choose a different language for each variant.
        </small>
      )}
    </>
  )
}
