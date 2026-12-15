import SamplePreview, { type SampleProps } from '../SamplePreview'
import { insertAtSelection } from '../insertAtSelection'
import './variant.css'
import { useRef, useState } from 'react'
import { validOption, type VariantMessage } from '@i18n-studio/core'

type Props = SampleProps & {
  message: VariantMessage
  locale: string
  onChange: (source: string) => void
}

export default function VariantEditor({ showSample, message, locale, onChange }: Props) {
  const [sample, setSample] = useState(message.kind === 'select' ? 'other' : '1')
  const count = Number(sample)
  const ordinal = message.kind === 'selectordinal'
  const preview =
    message.kind === 'select'
      ? message.preview(sample)
      : sample && Number.isFinite(count)
        ? message.preview(count)
        : null
  return (
    <div className="variant">
      {message.kind === 'select' ? (
        <label>
          Preview option
          <select
            aria-label="Preview option"
            value={preview?.selector}
            onChange={(event) => setSample(event.target.value)}
          >
            {message.forms.map(({ selector }) => (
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
              onChange={(event) => setSample(event.target.value)}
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
                aria-pressed={!!preview && value === count}
                onClick={() => setSample(String(value))}
              >
                {value}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="example" aria-live="polite">
        <small>
          {message.argument} → {preview?.selector ?? '—'}
        </small>
        <div role="group" aria-label="Formatted message" lang={locale}>
          {preview?.text ?? 'Enter a number'}
        </div>
      </div>
      {showSample && <SamplePreview showSample={showSample} text={preview?.text ?? null} />}
      <p>
        {message.kind === 'select'
          ? 'Default is used for any unlisted value.'
          : 'Use # where the number should appear.'}
      </p>
      {message.forms.map(({ selector, value }) => (
        <div key={selector} className={preview?.selector === selector ? 'active' : undefined}>
          <FormRow
            selector={selector}
            value={value}
            message={message}
            locale={locale}
            onChange={onChange}
          />
        </div>
      ))}
      {message.kind === 'select' ? (
        <AddOption message={message} onChange={onChange} onSelect={setSample} />
      ) : (
        <AddForm message={message} locale={locale} onChange={onChange} />
      )}
    </div>
  )
}

function describe(selector: string, locale: string, kind: VariantMessage['kind']) {
  if (selector === 'other') return 'Default · other'
  if (kind === 'select') return selector
  if (selector.startsWith('=')) return 'Exactly ' + selector.slice(1)
  const rules = new Intl.PluralRules(locale, {
    type: kind === 'selectordinal' ? 'ordinal' : 'cardinal',
  })
  const examples = [
    0, 1, 2, 3, 4, 5, 6, 7, 10, 11, 12, 20, 21, 22, 23, 100, 101, 102, 1000000, 0.1, 1.5,
  ]
    .filter((n) => rules.select(n) === selector)
    .slice(0, 3)
  return examples.length ? selector + ' · ' + examples.join(', ') : selector
}

function AddForm({ message, locale, onChange }: Props) {
  const [choice, setChoice] = useState('')
  const [number, setNumber] = useState(
    message.forms.some((form) => form.selector === '=0') ? '2' : '0',
  )
  const selected =
    choice === 'exact' || message.missing.includes(choice)
      ? choice
      : (message.missing[0] ?? 'exact')
  const exact = selected === 'exact'
  const selector = exact ? '=' + number : selected
  const duplicate = message.forms.some((form) => form.selector === selector)
  const invalid = exact && (!/^(0|[1-9]\d*)$/.test(number) || !Number.isSafeInteger(Number(number)))
  return (
    <>
      <div className="add-form">
        <select aria-label="Form type" value={selected} onChange={(e) => setChoice(e.target.value)}>
          {message.missing.map((category) => (
            <option key={category} value={category}>
              {describe(category, locale, message.kind)}
            </option>
          ))}
          <option value="exact">Exact number</option>
        </select>
        {exact && (
          <input
            aria-label="Exact number"
            inputMode="numeric"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
        )}
        <button
          type="button"
          disabled={invalid || duplicate}
          onClick={() => {
            const value = message.forms.find((form) => form.selector === 'other')?.value ?? ''
            onChange(message.edit(selector, value))
            setChoice('')
          }}
        >
          Add form
        </button>
      </div>
      {duplicate && <small>This number already has a form.</small>}
      {invalid && <small>Enter a whole number starting at zero.</small>}
    </>
  )
}

function FormRow({
  selector,
  value,
  message,
  locale,
  onChange,
}: Props & { selector: string; value: string }) {
  const field = useRef<HTMLTextAreaElement>(null)
  function insert() {
    insertAtSelection(field.current, '#', (text) => onChange(message.edit(selector, text)))
  }
  return (
    <div className="form-heading">
      <div className="form-actions">
        <strong>{describe(selector, locale, message.kind)}</strong>
        {message.kind !== 'select' && (
          <button type="button" aria-label={'Insert number into ' + selector} onClick={insert}>
            Insert number
          </button>
        )}
        {selector !== 'other' && (
          <button
            type="button"
            aria-label={'Remove ' + selector + ' form'}
            onClick={() => onChange(message.remove(selector))}
          >
            Remove
          </button>
        )}
      </div>
      <textarea
        ref={field}
        aria-label={selector + ' form'}
        lang={locale}
        rows={1}
        placeholder="Enter text"
        value={value}
        onChange={(event) => onChange(message.edit(selector, event.target.value))}
      />
    </div>
  )
}

function AddOption({
  message,
  onChange,
  onSelect,
}: Pick<Props, 'message' | 'onChange'> & { onSelect: (selector: string) => void }) {
  const [name, setName] = useState('')
  const duplicate = message.forms.some((form) => form.selector === name)
  const problem = duplicate
    ? 'This option already exists.'
    : name && !validOption(name)
      ? 'Use letters, digits or underscores.'
      : ''
  function add() {
    if (problem || !name) return
    const fallback = message.forms.find((form) => form.selector === 'other')
    onChange(message.edit(name, fallback?.value ?? ''))
    onSelect(name)
    setName('')
  }
  return (
    <>
      <div className="add-form">
        <input
          aria-label="Option name"
          placeholder="Option name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              add()
            }
          }}
        />
        <button type="button" disabled={!name || !!problem} onClick={add}>
          Add option
        </button>
      </div>
      {problem && <small>{problem}</small>}
    </>
  )
}

export const variantLabels = {
  plural: 'Plural forms',
  select: 'Select options',
  selectordinal: 'Ordinal forms',
}
