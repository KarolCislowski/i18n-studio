import SamplePreview, { type SampleProps } from '../SamplePreview'
import { insertAtSelection } from '../insertAtSelection'
import { useRef, useState } from 'react'
import { readInterpolation, sampleValues, type Variable, type Samples } from '@i18n-studio/core'
import { languageName } from '../languages'
import './variables.css'

const zones = ['UTC', ...Intl.supportedValuesOf('timeZone').filter((zone) => zone !== 'UTC')]
const currencies = Intl.supportedValuesOf('currency')
function temporal(type: Variable['type']) {
  return type === 'date' || type === 'time'
}
function token({ name, type, currency }: Variable) {
  if (type === 'text') return '{' + name + '}'
  const format =
    type === 'currency' ? 'number, ::currency/' + currency : type === 'time' ? 'time, short' : type
  return '{' + name + ', ' + format + '}'
}
type Props = { variables: Variable[]; samples: Samples }
export function VariableSamples({
  variables,
  samples,
  onChange,
  onRemove,
}: Props & { onChange: (samples: Samples) => void; onRemove?: (name: string) => void }) {
  return (
    <div className="variable-samples">
      {variables.map(({ name, type, currency }) => (
        <div key={name}>
          <label>
            {name} · {currency ?? type}
            {temporal(type) ? ' (UTC)' : ''}
            <input
              aria-label={'Sample for ' + name}
              type={temporal(type) ? 'datetime-local' : type === 'text' ? 'text' : 'number'}
              step={type === 'number' || type === 'currency' ? 'any' : undefined}
              placeholder="Sample value"
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
              value={Object.hasOwn(samples, name) ? (samples[name] ?? '') : ''}
              onChange={(event) => onChange({ ...samples, [name]: event.target.value })}
            />
          </label>
          {onRemove && (
            <button
              type="button"
              aria-label={'Remove variable ' + name}
              onClick={() => onRemove(name)}
            >
              Remove
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function VariableField({
  variables,
  samples,
  locale,
  value,
  onChange,
  inspector = false,
  showSample,
}: Props &
  SampleProps & {
    locale: string
    value: string
    onChange: (value: string) => void
    inspector?: boolean
  }) {
  const [zone, setZone] = useState('UTC')
  const field = useRef<HTMLTextAreaElement>(null)
  const language = languageName(locale)
  const message = readInterpolation(value)
  const matches = message?.matches(variables)
  const formatted = matches ? (message?.preview(locale, samples, zone) ?? null) : null
  function insert(item: Variable) {
    insertAtSelection(field.current, token(item), onChange)
  }
  return (
    <div className="variable-field">
      <label>
        {inspector ? 'Translation' : language}
        <textarea
          ref={field}
          aria-label={inspector ? 'Translation' : language + ' translation'}
          lang={locale}
          rows={3}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      <div className="insert-variable">
        {variables.map((variable) => (
          <button
            type="button"
            key={variable.name}
            aria-label={'Insert ' + variable.name + ' in ' + language}
            onClick={() => insert(variable)}
          >
            + {variable.name}
          </button>
        ))}
      </div>
      {variables.some((v) => temporal(v.type)) && (
        <label>
          Preview time zone
          <select
            aria-label={'Preview time zone for ' + language}
            value={zone}
            onChange={(event) => setZone(event.target.value)}
          >
            {zones.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
      )}
      {value.trim() && (
        <div className="variable-preview" aria-live="polite">
          {matches ? (
            <div lang={locale}>{formatted ?? 'Enter sample values to preview.'}</div>
          ) : (
            'Use the listed variables with their original types.'
          )}
        </div>
      )}
      {showSample && (
        <SamplePreview
          values={sampleValues(variables, samples) ?? {}}
          showSample={showSample}
          text={formatted}
        />
      )}
    </div>
  )
}

export function AddVariable({
  variables,
  onAdd,
}: {
  variables: Variable[]
  onAdd: (variable: Variable) => void
}) {
  const [name, setName] = useState('')
  const [type, setType] = useState<Variable['type']>('text')
  const [currency, setCurrency] = useState('USD')
  const problem = variables.some((v) => v.name === name)
    ? 'This name is already in use.'
    : name && !/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(name)
      ? 'Use letters, digits and underscores. Start with a letter or underscore.'
      : ''
  function add() {
    if (!name || problem) return
    onAdd(type === 'currency' ? { name, type, currency } : { name, type })
    setName('')
  }
  return (
    <>
      <div className="add-variable">
        <label>
          Variable name
          <input
            placeholder="e.g. name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                add()
              }
            }}
          />
        </label>
        <label>
          Variable type
          <select
            value={type}
            onChange={(event) => setType(event.target.value as Variable['type'])}
          >
            <option value="text">Text</option>
            <option value="number">Number</option>
            <option value="currency">Currency</option>
            <option value="date">Date</option>
            <option value="time">Time</option>
          </select>
        </label>
        {type === 'currency' && (
          <label>
            Currency code
            <select value={currency} onChange={(event) => setCurrency(event.target.value)}>
              {currencies.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
        )}
        <button type="button" disabled={!name || !!problem} onClick={add}>
          Add variable
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
    </>
  )
}
