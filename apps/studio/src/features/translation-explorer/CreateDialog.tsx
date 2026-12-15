import PluralEditor from '../../shared/plural-editor'
import { VariableSamples, VariableField, AddVariable } from '../../shared/variables'
import { readInterpolation, type Samples, type Variable, readPlural } from '@i18n-studio/core'
import { KeyInput } from './KeyInput'
import type { Candidate } from '../../shared/candidate'
import { useEffect, useRef, useState } from 'react'
import { languages } from '../../shared/languages'
import { reviewChanges, applyChanges, type Review, type CatalogRow } from '../../shared/catalog'

export type NewMessage = { key: string; locale: string }

export type CreateDraft = NewMessage & { candidate?: Candidate }

export function CreateDialog({
  initial,
  rows,
  onCancel,
  onCreated,
}: {
  initial: CreateDraft
  rows: CatalogRow[]
  onCancel: () => void
  onCreated: (entry: CatalogRow) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [key, setKey] = useState(initial.key)
  const [drafts, setDrafts] = useState<Record<string, string>>({
    [initial.locale]: initial.candidate?.text ?? '',
  })
  const [mode, setMode] = useState<'plain' | 'variables' | 'plural'>('plain')
  const pluralMode = mode === 'plural'
  const variableMode = mode === 'variables'
  const [samples, setSamples] = useState<Samples>({})
  const [variables, setVariables] = useState<Variable[]>(() => {
    const row = rows.find((item) => item.key === initial.key)
    for (const text of Object.values(row?.values ?? {})) {
      const message = readInterpolation(text)
      if (message?.variables.length) return message.variables
    }
    return []
  })
  const [plurals, setPlurals] = useState<Record<string, string>>({})
  const source = initial.key ? rows.find((row) => row.key === initial.key)?.values : undefined
  const argument =
    Object.entries(source ?? {})
      .map(([locale, text]) => readPlural(text, locale)?.argument)
      .find(Boolean) ?? 'count'
  const template = '{' + argument + ', plural, other {}}'
  const location = initial.candidate?.location
  const [replace, setReplace] = useState(Boolean(location))
  const codes = initial.key
    ? [initial.locale]
    : [initial.locale, ...Object.keys(languages).filter((code) => code !== initial.locale)]
  const existing = replace ? (rows.find((row) => row.key === key)?.values ?? {}) : {}
  const values = Object.fromEntries(
    Object.entries(pluralMode ? plurals : drafts).filter(
      ([code, text]) =>
        !Object.hasOwn(existing, code) &&
        text.trim() &&
        (!pluralMode || readPlural(text, code)?.forms.some((form) => form.value.trim()) !== false),
    ),
  )
  const hasExisting = Object.keys(existing).length > 0
  const reuse = hasExisting && !Object.keys(values).length
  const action = reuse ? 'Use existing key' : replace ? 'Create & replace' : 'Create'
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    ref.current?.showModal()
    ref.current?.querySelector<HTMLInputElement>('input[role="combobox"]')?.focus()
  }, [])
  async function submit(preview: boolean) {
    setBusy(true)
    setError('')
    try {
      if (!hasExisting && !Object.keys(values).length)
        throw new Error('Enter at least one translation.')
      if (variableMode) {
        if (!variables.length) throw new Error('Add at least one variable.')
        for (const [code, text] of Object.entries(values)) {
          if (!readInterpolation(text)?.matches(variables))
            throw new Error(
              'Check the ' +
                languages[code] +
                ' translation. Expected variables: ' +
                variables.map((v) => v.name + ' (' + v.type + ')').join(', ') +
                '.',
            )
        }
      }
      if (pluralMode) {
        for (const [code, text] of Object.entries(values)) {
          const message = readPlural(text, code)
          if (!message || message.forms.some((form) => !form.value.trim()))
            throw new Error(
              'Complete all forms for ' + languages[code] + ' or remove unused forms.',
            )
        }
      }
      const input = { key, values, existing, ...(location && replace ? { location } : {}) }
      const plan = review ?? (await reviewChanges(input))
      if (preview) {
        setReview(plan)
        setBusy(false)
        return
      }
      onCreated(await applyChanges(input, plan))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the translation.')
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="create-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit(false)
        }}
      >
        <h2 id="create-title">{initial.key ? 'Add translation' : 'Add key'}</h2>
        {location && (
          <p className="source-path">
            {location.path}:{location.line}
          </p>
        )}
        <fieldset disabled={busy || !!review}>
          {!review && !replace && (
            <div className="modes">
              <button
                type="button"
                aria-pressed={mode === 'plain'}
                onClick={() => setMode('plain')}
              >
                Plain text
              </button>
              <button
                type="button"
                aria-pressed={variableMode}
                onClick={() => setMode('variables')}
              >
                Variables
              </button>
              <button type="button" aria-pressed={pluralMode} onClick={() => setMode('plural')}>
                Plural forms
              </button>
            </div>
          )}
          <KeyInput
            value={key}
            onChange={setKey}
            rows={rows}
            readOnly={Boolean(initial.key) || !!review || busy}
          />
          {!review && (
            <>
              {variableMode && (
                <>
                  <p className="source-hint">
                    Add the variables your component supplies. Insert each one in every translation.
                    Samples are only used for preview.
                  </p>
                  <AddVariable
                    variables={variables}
                    onAdd={(variable) => setVariables([...variables, variable])}
                  />
                  <VariableSamples
                    variables={variables}
                    samples={samples}
                    onChange={setSamples}
                    onRemove={(name) => setVariables(variables.filter((v) => v.name !== name))}
                  />
                </>
              )}
              {pluralMode && (
                <p className="source-hint">
                  Start with the default text, then add exceptions. Your component must supply a
                  number named <strong>{argument}</strong>.
                </p>
              )}
              {codes.length > 1 && (
                <p className="source-hint">
                  Enter one or more translations. Blank languages can be added later.
                </p>
              )}
              <div className="translation-fields">
                {codes.map((code) => {
                  if (variableMode)
                    return (
                      <VariableField
                        key={code}
                        variables={variables}
                        samples={samples}
                        locale={code}
                        value={drafts[code] ?? ''}
                        onChange={(value) => setDrafts({ ...drafts, [code]: value })}
                      />
                    )
                  if (pluralMode) {
                    const text = plurals[code] ?? template
                    const message = readPlural(text, code)
                    const update = (value: string) => setPlurals({ ...plurals, [code]: value })
                    return (
                      <div
                        className="plural-language"
                        role="group"
                        aria-label={languages[code]}
                        key={code}
                      >
                        <strong>{languages[code]}</strong>
                        {message ? (
                          <PluralEditor message={message} locale={code} onChange={update} />
                        ) : (
                          <label>
                            Check the message syntax
                            <textarea value={text} onChange={(e) => update(e.target.value)} />
                          </label>
                        )}
                      </div>
                    )
                  }
                  const saved = Object.hasOwn(existing, code)
                  return (
                    <label key={code}>
                      <span>
                        {languages[code]}{' '}
                        <small>
                          {code.toUpperCase()}
                          {saved ? ' · Saved' : ''}
                        </small>
                      </span>
                      <textarea
                        aria-label={languages[code] + ' translation'}
                        lang={code}
                        rows={3}
                        readOnly={saved}
                        value={saved ? existing[code] : (drafts[code] ?? '')}
                        onChange={(event) => setDrafts({ ...drafts, [code]: event.target.value })}
                      />
                    </label>
                  )
                })}
              </div>
            </>
          )}
          {location && !review && (
            <label className="replace-source">
              <input
                type="checkbox"
                checked={replace}
                disabled={mode !== 'plain'}
                onChange={(event) => setReplace(event.target.checked)}
              />
              Replace text in component{mode !== 'plain' && ' (requires a plain message)'}
            </label>
          )}
        </fieldset>
        {hasExisting && <p className="source-hint">Existing translations will stay unchanged.</p>}
        {initial.candidate && !replace && (
          <p className="source-hint">Only the catalog entries will be created.</p>
        )}
        {review && (
          <div className="change-preview">
            <h3>Component</h3>
            <pre>
              <del>{review.before}</del>
              <ins>{review.after}</ins>
            </pre>
            {Object.entries(values).map(([code, text]) => (
              <div key={code}>
                <h3>{code}.json</h3>
                <pre>
                  <ins>
                    {key} = {JSON.stringify(text)}
                  </ins>
                </pre>
              </div>
            ))}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          {review ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setReview(null)
                setError('')
              }}
            >
              Back
            </button>
          ) : (
            replace && (
              <button
                type="button"
                className="preview-changes"
                disabled={busy}
                onClick={(event) => {
                  if (event.currentTarget.form?.reportValidity()) void submit(true)
                }}
              >
                Preview changes
              </button>
            )
          )}
          <button type="submit" disabled={busy}>
            {review ? 'Apply changes' : action}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
