import type { VariantMessage } from '@i18n-studio/core'

type Props = {
  kind: VariantMessage['kind']
  options: string[]
  sample: string
  onChange: (value: string) => void
}

export function VariantSample({ kind, options, sample, onChange }: Props) {
  const ordinal = kind === 'selectordinal'
  return (
    <>
      {kind === 'select' ? (
        <label>
          Preview option
          <select
            aria-label="Preview option"
            value={sample}
            onChange={(event) => onChange(event.target.value)}
          >
            {options.map((selector) => (
              <option key={selector} value={selector}>
                {selector === 'other' ? 'Default' : selector}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <>
          <label>
            {ordinal ? 'Preview position' : 'Preview count'}
            <input
              type="number"
              step="any"
              value={sample}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
            />
          </label>
          <div className="samples">
            {(ordinal ? [1, 2, 3, 11, 12, 22] : [0, 1, 2, 5, 12, 22]).map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={sample !== '' && value === Number(sample)}
                onClick={() => onChange(String(value))}
              >
                {value}
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}
