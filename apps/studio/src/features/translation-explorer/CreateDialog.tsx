import { SourceInspector } from './SourceInspector'
import { HelpLink } from '../../shared/HelpLink'
import type { WithPreviewMessage } from '../../shared/catalog'
import { SourceArguments, previewCount, initialArguments, preserveCount } from './SourceArguments'
import { useModalDialog } from '../../shared/useModalDialog'
import { FileReview } from '../file-review'
import { useId, useMemo, useState } from 'react'
import { keyIdeas, exactKeys } from './keyIdeas'
import { SuggestedKeys } from './SuggestedKeys'
import { TranslationMemory } from './TranslationMemory'
import VariantEditor, { variantLabels } from '../../shared/variant-editor'
import { VariableSamples, VariableField, AddVariable } from '../../shared/variables'
import { readInterpolation, type Samples, type Variable, readVariant } from '@i18n-studio/core'
import { KeyInput } from './KeyInput'
import type { Candidate } from '../../shared/candidate'
import { languages } from '../../shared/languages'
import { reviewChanges, applyChanges, type Review, type CatalogRow } from '../../shared/catalog'

type VariantKind = keyof typeof variantLabels
const defaults = { plural: 'count', select: 'status', selectordinal: 'position' }
const modes = ['plural', 'select', 'selectordinal'] as const

export type NewMessage = { key: string; locale: string }

export type CreateDraft = NewMessage & { candidate?: Candidate }

type Props = {
  withPreviewMessage: WithPreviewMessage
  view: string | undefined
  visible: string[]
  initial: CreateDraft
  rows: CatalogRow[]
  onCancel: () => void
  onFindRepeated: (text: string, choose: (candidate: Candidate) => void) => void
  onExclude: (id: string) => Promise<void>
  onCreated: (entry: CatalogRow) => void
}

export function CreateDialog(props: Props) {
  const [match, select] = useState<{ candidate: Candidate; key: string }>()
  return (
    <>
      <CreateForm
        {...props}
        suspended={!!match}
        search={(text, key) =>
          props.onFindRepeated(text, (candidate) => select({ candidate, key }))
        }
      />
      {match && (
        <CreateForm
          {...props}
          initial={{ ...props.initial, candidate: match.candidate }}
          suggestedKey={match.key}
          onCancel={() => select(undefined)}
        />
      )}
    </>
  )
}

function CreateForm({
  suggestedKey,
  suspended,
  search,
  withPreviewMessage,
  initial,
  view,
  visible,
  rows,
  onCancel,
  onCreated,
  onExclude,
}: Props & {
  suggestedKey?: string
  suspended?: boolean
  search?: (text: string, key: string) => void
}) {
  const titleId = useId()
  const ref = useModalDialog('input[role="combobox"]', suspended)
  const [key, setKey] = useState(suggestedKey ?? initial.key)
  const location = initial.candidate?.location
  const binding = location?.binding
  const [bindings, setBindings] = useState<Record<string, string>>(() => initialArguments(binding))
  const [drafts, setDrafts] = useState<Record<string, string>>({
    [initial.locale]:
      binding && binding.kind !== 'plural' ? binding.message : (initial.candidate?.text ?? ''),
  })
  const [mode, setMode] = useState<'plain' | 'variables' | VariantKind>(binding?.kind ?? 'plain')
  const variantMode = mode === 'plain' || mode === 'variables' ? null : mode
  const variableMode = mode === 'variables'
  const [samples, setSamples] = useState<Samples>({})
  const [variables, setVariables] = useState<Variable[]>(() => {
    if (binding?.kind === 'variables') return readInterpolation(binding.message)?.variables ?? []
    const row = rows.find((item) => item.key === initial.key)
    for (const text of Object.values(row?.values ?? {})) {
      const message = readInterpolation(text)
      if (message?.variables.length) return message.variables
    }
    return []
  })
  const [variants, setVariants] = useState<Partial<Record<VariantKind, Record<string, string>>>>(
    binding?.kind === 'plural' ? { plural: { [initial.locale]: binding.message } } : {},
  )
  const source = initial.key ? rows.find((row) => row.key === initial.key)?.values : undefined
  const reference = variantMode
    ? Object.entries(source ?? {})
        .map(([locale, text]) => readVariant(text, locale))
        .find((model) => model?.kind === variantMode)
    : null
  const argument = variantMode ? (reference?.argument ?? defaults[variantMode]) : ''
  const template = '{' + argument + ', ' + variantMode + ', other {}}'
  const translations = variantMode ? (variants[variantMode] ?? {}) : drafts
  const [replace, setReplace] = useState(Boolean(location))
  const bound = replace && !!binding
  const codes = initial.key
    ? [initial.locale]
    : [initial.locale, ...Object.keys(languages).filter((code) => code !== initial.locale)]
  const existing = replace ? (rows.find((row) => row.key === key)?.values ?? {}) : {}
  const values = Object.fromEntries(
    Object.entries(translations).filter(
      ([code, text]) =>
        !Object.hasOwn(existing, code) &&
        text.trim() &&
        (!variantMode ||
          readVariant(text, code)?.forms.some((form) => form.value.trim()) !== false),
    ),
  )
  const hasExisting = Object.keys(existing).length > 0
  const reuse = hasExisting && !Object.keys(values).length
  const action = reuse ? 'Use existing key' : replace ? 'Create & replace' : 'Create'
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ideas = useMemo(
    () => (location ? keyIdeas(location, initial.candidate?.text ?? '', view, rows) : []),
    [location, initial.candidate, view, rows],
  )
  const matches = useMemo(
    () =>
      location && replace && mode === 'plain' && !hasExisting
        ? exactKeys(rows, drafts, initial.locale, visible, location.namespaces ?? [])
        : [],
    [location, replace, mode, hasExisting, rows, drafts, initial.locale, visible],
  )
  function chooseKey(next: string) {
    setKey(next)
    setError('')
  }
  function copyTranslations(additions: CatalogRow['values']) {
    const updated = { ...translations, ...additions }
    if (variantMode) setVariants({ ...variants, [variantMode]: updated })
    else setDrafts(updated)
    setError('')
  }
  async function exclude() {
    if (!location?.occurrence) return
    setBusy(true)
    setError('')
    try {
      await onExclude(location.occurrence)
      onCancel()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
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
      if (variantMode) {
        for (const [code, text] of Object.entries(values)) {
          const message = readVariant(text, code)
          if (
            !message ||
            message.kind !== variantMode ||
            message.argument !== argument ||
            message.forms.some((form) => !form.value.trim())
          )
            throw new Error(
              'Complete all forms for ' + languages[code] + ' or remove unused forms.',
            )
        }
      }
      if (bound && binding.origin?.unverified && bindings.$numeric !== 'yes')
        throw Error('Confirm that the count source returns a number before replacing this label.')
      const input = {
        key,
        values:
          bound && bindings.$format === 'keep'
            ? Object.fromEntries(
                Object.entries(values).map(([code, text]) => [code, preserveCount(text)]),
              )
            : values,
        existing,
        ...(location && replace ? { location } : {}),
        ...(bound ? { bindings } : {}),
      }
      const plan = review ?? (await reviewChanges(input))
      if (preview || (!review && (plan.addsTranslator || bound))) {
        setReview(plan)
        setBusy(false)
        return
      }
      const save = () => applyChanges(input, plan)
      onCreated(
        await (input.location && !reuse ? withPreviewMessage(key, input.values, save) : save()),
      )
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the translation.')
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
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
        <h2 id={titleId}>{initial.key ? 'Add translation' : 'Add key'}</h2>
        {location && (
          <p className="source-path">
            {location.path}:{location.line}
          </p>
        )}
        {!review && initial.candidate && (
          <SourceInspector
            location={location}
            messageKey={key}
            replace={replace}
            chooseKey={chooseKey}
          />
        )}
        {suggestedKey !== undefined && (
          <p className="source-hint">
            Review the matched expression. Cancel to return to your original draft.
          </p>
        )}
        {search && !binding && !review && initial.candidate && (
          <button
            type="button"
            disabled={busy}
            onClick={() => search(initial.candidate!.text, key)}
          >
            {location ? 'Find other occurrences' : 'Find in project'}
          </button>
        )}
        {location?.occurrence && !review && (
          <button
            type="button"
            className="exclude-copy"
            disabled={busy}
            onClick={exclude}
            title="Hide this occurrence from translation suggestions in all languages"
          >
            Exclude from translation
          </button>
        )}
        <fieldset disabled={busy || !!review}>
          {!review && bound && (
            <SourceArguments binding={binding} values={bindings} onChange={setBindings} />
          )}
          {!review && (!replace || bound) && (
            <div className="modes">
              <button
                type="button"
                disabled={bound}
                aria-pressed={mode === 'plain'}
                onClick={() => setMode('plain')}
              >
                Plain text
              </button>
              <button
                type="button"
                disabled={bound && binding.kind !== 'variables'}
                aria-pressed={variableMode}
                onClick={() => setMode('variables')}
              >
                Variables
              </button>
              {modes.map((kind) => (
                <button
                  type="button"
                  key={kind}
                  disabled={bound && binding.kind !== kind}
                  aria-pressed={mode === kind}
                  onClick={() => setMode(kind)}
                >
                  {variantLabels[kind]}
                </button>
              ))}
            </div>
          )}
          {!review && !hasExisting && replace && (ideas.length > 0 || matches.length > 0) && (
            <SuggestedKeys
              ideas={ideas}
              current={key}
              matches={matches}
              drafts={drafts}
              codes={codes}
              locale={initial.locale}
              visible={visible}
              chooseKey={chooseKey}
              copyTranslations={copyTranslations}
            />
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
                    {bound
                      ? 'Insert each component argument in every translation.'
                      : 'Add the variables your component supplies. Insert each one in every translation.'}
                    Samples are only used for preview.
                  </p>
                  {!bound && (
                    <AddVariable
                      variables={variables}
                      onAdd={(variable) => setVariables([...variables, variable])}
                    />
                  )}
                  <VariableSamples
                    variables={variables}
                    samples={samples}
                    onChange={setSamples}
                    {...(bound
                      ? {}
                      : {
                          onRemove: (name: string) =>
                            setVariables(variables.filter((v) => v.name !== name)),
                        })}
                  />
                </>
              )}
              {variantMode && !bound && (
                <p className="source-hint">
                  Start with the default text, then add exceptions. Your component must supply a{' '}
                  {variantMode === 'select' ? 'string' : 'number'} named <strong>{argument}</strong>
                  .
                </p>
              )}
              {codes.length > 1 && (
                <p className="source-hint">
                  Enter one or more translations. Blank languages can be added later.
                </p>
              )}
              <div className="translation-fields">
                {codes.map((code) => {
                  if (bound && Object.hasOwn(existing, code))
                    return (
                      <p className="source-hint" key={code}>
                        {languages[code]} · Saved
                        <br />
                        {existing[code]}
                      </p>
                    )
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
                  if (variantMode) {
                    const text = translations[code] ?? template
                    const message = readVariant(text, code)
                    const update = (value: string) =>
                      setVariants({
                        ...variants,
                        [variantMode]: { ...translations, [code]: value },
                      })
                    return (
                      <div
                        className="variant-language"
                        role="group"
                        aria-label={languages[code]}
                        key={code}
                      >
                        <strong>{languages[code]}</strong>
                        {message ? (
                          <VariantEditor
                            key={variantMode}
                            initialSample={
                              binding?.kind === 'plural' && variantMode === 'plural'
                                ? previewCount(initial.candidate?.text ?? '')
                                : '1'
                            }
                            message={message}
                            locale={code}
                            onChange={update}
                          />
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
          {!review && !hasExisting && (
            <TranslationMemory
              rows={rows}
              target={key}
              drafts={translations}
              source={source}
              codes={codes}
              exclude={matches}
              onCopy={copyTranslations}
            />
          )}
          {location && !review && (
            <label className="replace-source">
              <input
                type="checkbox"
                checked={replace}
                disabled={binding ? mode !== binding.kind : mode !== 'plain'}
                onChange={(event) => setReplace(event.target.checked)}
              />
              Replace text in component
              {!binding && mode !== 'plain' && ' (requires a plain message)'}
            </label>
          )}
        </fieldset>
        {hasExisting && <p className="source-hint">Existing translations will stay unchanged.</p>}
        {initial.candidate && !replace && (
          <p className="source-hint">Only the catalog entries will be created.</p>
        )}
        {review && (
          <div className="change-preview">
            <FileReview token={review.token} />
            {replace && (
              <>
                <h3>Component</h3>
                {review.addsTranslator && (
                  <p>
                    This component needs a translator. Review the proposed translator and any new
                    import before applying.
                  </p>
                )}
                <pre>
                  <del>{review.before}</del>
                  <ins>{review.after}</ins>
                </pre>
              </>
            )}
            {Object.entries(values).map(([code, text]) => (
              <div key={code}>
                <h3>{code}.json</h3>
                <pre>
                  <ins>
                    {key} ={' '}
                    {JSON.stringify(
                      bound && bindings.$format === 'keep' ? preserveCount(text) : text,
                    )}
                  </ins>
                </pre>
              </div>
            ))}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        {error && replace && <HelpLink topic="translator" />}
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
          )}
          <button type="submit" disabled={busy}>
            {review ? 'Apply changes' : action}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
