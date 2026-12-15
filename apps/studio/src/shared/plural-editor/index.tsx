import SamplePreview, { type SampleProps } from '../SamplePreview'
import { insertAtSelection } from '../insertAtSelection'
import './plural.css'
import { useRef, useState } from 'react'
import type { PluralMessage } from '@i18n-studio/core'

type Props = SampleProps & {
  message: PluralMessage
  locale: string
  onChange: (source: string) => void
}

export default function PluralEditor({ showSample, message, locale, onChange }: Props) {
  const [sample, setSample] = useState('1')
  const count = Number(sample)
  const preview = sample && Number.isFinite(count) ? message.preview(count) : null
  return (
    <div className="plural">
      <label>
        Preview count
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
        {[0, 1, 2, 5, 12, 22].map((value) => (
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
      <div className="example" aria-live="polite">
        <small>
          {message.argument} → {preview?.selector ?? '—'}
        </small>
        <div role="group" aria-label="Formatted message" lang={locale}>
          {preview?.text ?? 'Enter a number'}
        </div>
      </div>
      {showSample && <SamplePreview showSample={showSample} text={preview?.text ?? null} />}
      <p>Use # where the number should appear.</p>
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
      <AddForm message={message} locale={locale} onChange={onChange} />
    </div>
  )
}

function describe(selector: string, locale: string) {
  if (selector === 'other') return 'Default · other'
  if (selector.startsWith('=')) return 'Exactly ' + selector.slice(1)
  const rules = new Intl.PluralRules(locale)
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
              {describe(category, locale)}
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
        <strong>{describe(selector, locale)}</strong>
        <button type="button" aria-label={'Insert number into ' + selector} onClick={insert}>
          Insert number
        </button>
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
