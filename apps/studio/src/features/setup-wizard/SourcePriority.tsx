import { ArrowUp, ArrowDown, Trash2 } from 'lucide-react'
import { customName, sourceLabels, type Source } from './routePreferences'

export default function SourcePriority({
  sources,
  onChange,
}: {
  sources: Source[]
  onChange: (sources: Source[]) => void
}) {
  function replace(index: number, value: Source) {
    onChange(sources.map((source, i) => (i === index ? value : source)))
  }
  function move(index: number, to: number) {
    const value = sources[index]
    if (!value || to < 0 || to >= sources.length) return
    const next = sources.slice()
    next.splice(index, 1)
    next.splice(to, 0, value)
    onChange(next)
  }
  return (
    <div className="source-order">
      <strong>Language priority</strong>
      <p>
        Try each source in order. Skip missing or unsupported values. Use the default language last.
      </p>
      {sources.map((source, i) => {
        const name = customName(source)
        return (
          <div key={i} className="source-row">
            <label>
              Source {i + 1}
              <select
                value={name === undefined ? source : 'custom'}
                onChange={(event) => {
                  const value = event.target.value
                  if (value === 'custom') replace(i, 'custom:')
                  else if (Object.hasOwn(sourceLabels, value))
                    replace(i, value as keyof typeof sourceLabels)
                }}
              >
                {Object.entries(sourceLabels).map(([id, label]) => (
                  <option
                    key={id}
                    value={id}
                    disabled={source !== id && sources.some((item) => item === id)}
                  >
                    {label}
                  </option>
                ))}
                <option value="custom">Custom source</option>
              </select>
            </label>
            <div className="source-actions">
              <button
                type="button"
                aria-label={'Move up source ' + (i + 1)}
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </button>
              <button
                type="button"
                aria-label={'Move down source ' + (i + 1)}
                disabled={i === sources.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </button>
              <button
                type="button"
                aria-label={'Remove source ' + (i + 1)}
                onClick={() => onChange(sources.filter((_, index) => index !== i))}
              >
                <Trash2 />
              </button>
            </div>
            {name !== undefined && (
              <div className="fields">
                <label>
                  Custom source name {i + 1}
                  <input
                    value={name}
                    placeholder="region"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => replace(i, `custom:${e.target.value}`)}
                  />
                </label>
              </div>
            )}
          </div>
        )
      })}
      <button type="button" onClick={() => onChange([...sources, 'custom:'])}>
        Add source
      </button>
      <p>
        Organization language comes from the current tenant. Use a short name for a value supplied
        by your app. Never enter code or credentials.
      </p>
    </div>
  )
}
