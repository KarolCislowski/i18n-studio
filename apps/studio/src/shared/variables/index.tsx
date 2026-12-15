import SamplePreview, { type SampleProps } from '../SamplePreview'
import { insertAtSelection } from '../insertAtSelection'
import { useRef, useState } from 'react'
import { readInterpolation, type Variable, type Samples } from '@i18n-studio/core'
import { languageName } from '../languages'
import './variables.css'

type Props = { variables: Variable[]; samples: Samples }
export function VariableSamples({
  variables,
  samples,
  onChange,
  onRemove,
}: Props & { onChange: (samples: Samples) => void; onRemove?: (name: string) => void }) {
  return (
    <div className="variable-samples">
      {variables.map(({ name, type }) => (
        <div key={name}>
          <label>
            {name} · {type}
            <input
              aria-label={'Sample for ' + name}
              type={type === 'number' ? 'number' : 'text'}
              step={type === 'number' ? 'any' : undefined}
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
  const field = useRef<HTMLTextAreaElement>(null)
  const language = languageName(locale)
  const message = readInterpolation(value)
  const matches = message?.matches(variables)
  const formatted = matches ? (message?.preview(locale, samples) ?? null) : null
  function insert({ name, type }: Variable) {
    const token = type === 'number' ? '{' + name + ', number}' : '{' + name + '}'
    insertAtSelection(field.current, token, onChange)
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
      {value.trim() && (
        <div className="variable-preview" aria-live="polite">
          {matches ? (
            <div lang={locale}>{formatted ?? 'Enter sample values to preview.'}</div>
          ) : (
            'Use the listed variables with their original types.'
          )}
        </div>
      )}
      {showSample && <SamplePreview showSample={showSample} text={formatted} />}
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
  const problem = variables.some((v) => v.name === name)
    ? 'This name is already in use.'
    : name && !/^[a-zA-Z_][a-zA-Z_0-9]*$/.test(name)
      ? 'Use letters, digits and underscores. Start with a letter or underscore.'
      : ''
  function add() {
    if (!name || problem) return
    onAdd({ name, type })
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
            onChange={(event) => setType(event.target.value === 'number' ? 'number' : 'text')}
          >
            <option value="text">Text</option>
            <option value="number">Number</option>
          </select>
        </label>
        <button type="button" disabled={!name || !!problem} onClick={add}>
          Add variable
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
    </>
  )
}
