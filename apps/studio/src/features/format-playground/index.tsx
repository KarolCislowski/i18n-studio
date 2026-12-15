import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, X, RotateCcw } from 'lucide-react'
import { locales, languageName } from '../../shared/languages'
import {
  formatSample,
  presets,
  sampleFor,
  supportedLocale,
  type PresetId,
  type Values,
} from './presets'
import './formats.css'

export default function FormatPlayground() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className="formats-trigger"
        aria-label="Format playground"
        title="Format playground"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <SlidersHorizontal />
        <span>Formats</span>
      </button>
      {open && <PlaygroundDialog onClose={() => setOpen(false)} />}
    </>
  )
}

function PlaygroundDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const [kind, setKind] = useState<PresetId>('number')
  const [samples, setSamples] = useState<Partial<Record<PresetId, Values>>>({})
  const values = samples[kind] ?? sampleFor(kind)
  const update = (sample: Values) => setSamples({ ...samples, [kind]: sample })
  return (
    <dialog ref={ref} className="formats" aria-labelledby="formats-title" onClose={onClose}>
      <div className="formats-heading">
        <h2 id="formats-title">Format playground</h2>
        <button aria-label="Close" onClick={() => ref.current?.close()}>
          <X />
        </button>
      </div>
      <div className="formats-grid">
        <div className="formats-inputs">
          <label>
            Format preset
            <select value={kind} onChange={(event) => setKind(event.target.value as PresetId)}>
              {Object.entries(presets).map(([id, preset]) => (
                <option key={id} value={id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </label>
          {presets[kind].fields.map((field) => {
            const props = {
              value: values[field.name] ?? '',
              onChange: (
                event: React.ChangeEvent<
                  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
                >,
              ) => update({ ...values, [field.name]: event.target.value }),
            }
            return (
              <label key={field.name}>
                {field.label}
                {field.options ? (
                  <select {...props}>
                    {field.options.map((option) => (
                      <option key={option}>{option}</option>
                    ))}
                  </select>
                ) : field.type === 'textarea' ? (
                  <textarea {...props} rows={4} />
                ) : (
                  <input
                    {...props}
                    type={field.type}
                    step={field.type === 'number' ? 'any' : undefined}
                  />
                )}
              </label>
            )
          })}
          {kind === 'currency' && (
            <small>Only the display changes. No exchange rate is applied.</small>
          )}
          <button onClick={() => update(sampleFor(kind))}>
            <RotateCcw /> Reset sample
          </button>
        </div>
        <Comparison kind={kind} values={values} />
      </div>
    </dialog>
  )
}

function Comparison({ kind, values }: { kind: PresetId; values: Values }) {
  const [extra, setExtra] = useState<string[]>([])
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const languages = [...locales, ...extra]
  function addLocale(event: React.FormEvent) {
    event.preventDefault()
    try {
      const locale = supportedLocale(input)
      if (languages.some((tag) => tag.toLowerCase() === locale.toLowerCase()))
        throw new Error('This locale is already shown.')
      setExtra([...extra, locale])
      setInput('')
      setError('')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Invalid locale.')
    }
  }
  return (
    <div className="formats-comparison">
      <h3>Compare locales</h3>
      <div aria-live="polite">
        {results(kind, values, languages, (locale) => {
          setExtra(extra.filter((tag) => tag !== locale))
          setError('')
        })}
      </div>
      <form onSubmit={addLocale}>
        <label>
          Additional locale
          <input
            placeholder="en-US"
            value={input}
            onChange={(event) => {
              setInput(event.target.value)
              setError('')
            }}
          />
        </label>
        <button type="submit">Add locale</button>
      </form>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
function results(
  kind: PresetId,
  values: Values,
  languages: string[],
  remove: (locale: string) => void,
) {
  try {
    return languages.map((locale) => {
      const name = languageName(locale)
      return (
        <div key={locale} className="formats-result">
          <div>
            <strong>{name}</strong>
            {name !== locale && <code>{locale}</code>}
            {!locales.includes(locale) && (
              <button aria-label={'Remove ' + locale} onClick={() => remove(locale)}>
                <X />
              </button>
            )}
          </div>
          <div role="group" aria-label={name + ' result'} lang={locale} dir="auto">
            {formatSample(kind, values, locale)}
          </div>
        </div>
      )
    })
  } catch (error) {
    return (
      <p role="alert">{error instanceof Error ? error.message : 'Could not format the sample.'}</p>
    )
  }
}
