import { Thumbnail } from '../media-thumbnail'
import type { mediaDiscovery } from '../../../server/media/discovery'
type Service = ReturnType<typeof mediaDiscovery>
export type Report = Awaited<ReturnType<Service['scan']>>
export type Review = ReturnType<Service['review']>
export type Item = Report['items'][number]
export type Choice = { source: string; key: string; locale?: string | undefined; uses: number[] }
export function SourceList({
  visible,
  scanId,
  run,
  variants,
  choices,
  update,
  defaults,
  locales,
}: {
  visible: Item[]
  scanId: string
  run: (input: object) => Promise<unknown>
  variants: Map<string, { key: string; locale: string }>
  choices: Map<string, Choice>
  update: (item: Item, choice?: Choice) => void
  defaults: (item: Item) => Choice
  locales: readonly string[]
}) {
  return (
    <div className="discovery-list">
      {visible.map((item) => {
        const choice = choices.get(item.source)
        return (
          <section key={item.source}>
            <label>
              <input
                type="checkbox"
                aria-label={'Select ' + item.source}
                checked={!!choice}
                onChange={(e) => update(item, e.target.checked ? defaults(item) : undefined)}
              />
              <Thumbnail type={item.type} source={item.source} scanId={scanId} run={run} />
              <strong>{item.source}</strong> · {item.type} · {item.uses.length} uses
            </label>
            {variants.has(item.source) && (
              <small>
                Suggested group · {variants.get(item.source)?.key} ·{' '}
                {variants.get(item.source)?.locale}
              </small>
            )}
            {choice && (
              <div className="discovery-fields">
                <label>
                  Key
                  <input
                    aria-label={'Key for ' + item.source}
                    value={choice.key}
                    onChange={(e) => update(item, { ...choice, key: e.target.value })}
                  />
                </label>
                <label>
                  Language
                  <select
                    aria-label={'Language for ' + item.source}
                    value={choice.locale ?? ''}
                    onChange={(e) =>
                      update(item, { ...choice, locale: e.target.value || undefined })
                    }
                  >
                    <option value="">All languages</option>
                    {locales.map((code) => (
                      <option key={code}>{code}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {item.uses.map((use, index) => (
              <label key={index}>
                <input
                  type="checkbox"
                  aria-label={
                    'Use ' +
                    use.component +
                    ' at ' +
                    use.path +
                    ':' +
                    use.line +
                    ' · ' +
                    use.attribute +
                    ' #' +
                    (index + 1)
                  }
                  checked={choice?.uses.includes(index) ?? false}
                  onChange={(e) => {
                    const uses = e.target.checked
                      ? [...(choice?.uses ?? []), index]
                      : (choice?.uses.filter((i) => i !== index) ?? [])
                    update(item, uses.length ? { ...(choice ?? defaults(item)), uses } : undefined)
                  }}
                />
                {use.component} · {use.attribute} · {use.path}:{use.line}
                {use.manualOnly ? ' · Manual edit' : ''}
              </label>
            ))}
          </section>
        )
      })}
    </div>
  )
}
