import { ActivationReadiness } from './ActivationReadiness'
import { FallbackEditor } from './FallbackEditor'
import { useEffect, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { languageSettings, listCatalog, type CatalogRow } from '../../shared/catalog'
import { localeCode } from '../../shared/localeCode'
import FileDiff from '../../shared/FileDiff'
import { coverage, describeLanguage, languageOptions } from './languages'
import type { LanguageInfo, LanguageReview } from '../../../server/languageManager'
import './languages.css'

type Selection = Parameters<typeof languageSettings.review>[0]
const labels = {
  draft: 'Draft created',
  fallback: 'Fallbacks updated',
  archive: 'Language archived',
  activate: 'Language activated',
}

function LanguageLabel({ code }: { code: string }) {
  const { english, native } = describeLanguage(code)
  return (
    <span className="language-label">
      <strong>{english}</strong> <code>{code}</code>
      {native !== english && (
        <small lang={code} dir="auto">
          {native}
        </small>
      )}
    </span>
  )
}

function LanguageList({
  locales,
  rows,
  info,
  onAdd,
  onFallbacks,
  onReview,
  busy,
}: {
  locales: string[]
  rows: CatalogRow[]
  info: LanguageInfo
  onAdd: () => void
  onFallbacks: () => void
  onReview: (selection: Selection) => void
  busy: boolean
}) {
  const codes = [
    ...new Set([...locales, ...(info.archived ?? []), ...(info.added ? [info.added] : [])]),
  ]
  return (
    <>
      <div className="language-heading">
        <h3>Project languages ({codes.length})</h3>
        {!info.reason && locales.length > 1 && (
          <button type="button" disabled={busy} onClick={onFallbacks}>
            Fallbacks
          </button>
        )}
        {codes.length < 100 && (!info.reason || info.manual) && (
          <button type="button" className="primary" disabled={busy} onClick={onAdd}>
            <Plus size={15} /> {info.manual ? 'Plan language' : 'Add language'}
          </button>
        )}
      </div>
      <p>Coverage counts nonblank translations across all catalog keys.</p>
      <ul className="language-list">
        {codes.map((code) => {
          const archived = info.archived?.includes(code)
          const draft = info.drafts?.includes(code)
          const canChange = !info.reason && code !== info.defaultLocale
          const { count, total, percent } = coverage(rows, code)
          return (
            <li key={code}>
              <LanguageLabel code={code} />
              <span className="default-language">
                {code === info.defaultLocale
                  ? 'Default'
                  : archived
                    ? 'Archived'
                    : draft
                      ? 'Draft'
                      : 'Active'}
              </span>
              <span className="language-coverage">
                {code === info.added ? (
                  'Restart required'
                ) : archived ? (
                  'Saved'
                ) : percent === null ? (
                  'No keys'
                ) : (
                  <>
                    {count} / {total} · {percent}%
                    <progress aria-label={code + ' catalog coverage'} value={count} max={total} />
                  </>
                )}
              </span>
              {canChange && (
                <div className="language-actions">
                  {(draft || archived) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onReview({ action: 'activate', code })}
                    >
                      {archived ? 'Reactivate' : 'Activate'}
                    </button>
                  )}
                  {!archived && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onReview({ action: 'archive', code })}
                    >
                      Archive
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {info.reason && <p role="status">{info.reason}</p>}
    </>
  )
}

function LanguagePicker({
  archived,
  manual,
  locales,
  busy,
  onReview,
  back,
}: {
  locales: string[]
  archived: string[]
  manual: boolean
  busy: boolean
  onReview: (code: Selection) => void
  back: () => void
}) {
  const [query, search] = useState('')
  const [code, select] = useState('')
  const [status, setStatus] = useState('draft')
  const [source, setSource] = useState('')
  const options = languageOptions(query, [...locales, ...archived])
  const exact = localeCode(query)
  return (
    <>
      <h3>{manual ? 'Plan language' : 'Add language'}</h3>
      <label>
        Language or regional code
        <input
          autoFocus
          type="search"
          value={query}
          disabled={busy}
          placeholder="German, Deutsch, de-AT…"
          onChange={(event) => {
            search(event.target.value)
            select('')
          }}
        />
      </label>
      {exact && locales.includes(exact) && <p>{exact} is already enabled.</p>}
      <div className="language-options">
        {options.map((item) => (
          <button
            type="button"
            key={item.code}
            aria-pressed={item.code === code}
            disabled={busy}
            onClick={() => select(item.code)}
          >
            <LanguageLabel code={item.code} />
            {item.code === code && <Check size={18} />}
          </button>
        ))}
        {!options.length && <p>No available languages match. Try a language code such as pt-BR.</p>}
      </div>
      {!manual && (
        <div className="language-start">
          <label>
            Language status
            <select
              disabled={busy}
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="draft">Draft · Studio only</option>
              <option value="active">Active · Public</option>
            </select>
          </label>
          {status === 'draft' && (
            <label>
              Start from
              <select
                disabled={busy}
                value={source}
                onChange={(event) => setSource(event.target.value)}
              >
                <option value="">Empty catalogs</option>
                {locales.map((locale) => (
                  <option key={locale} value={locale}>
                    {describeLanguage(locale).english} ({locale})
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <p>
        {manual
          ? 'Review manual steps for this language. Studio will not write files.'
          : status === 'draft'
            ? 'Only Studio can preview this language. Copied messages will be marked Needs review.'
            : 'The language will be active with empty catalogs. Add translations before deploying.'}
      </p>
      <footer>
        <button type="button" disabled={busy} onClick={back}>
          Back
        </button>
        <button
          type="button"
          className="primary"
          disabled={!code || busy}
          onClick={() =>
            onReview(
              manual || status === 'active'
                ? code
                : { code, action: 'draft', ...(source ? { copyFrom: source } : {}) },
            )
          }
        >
          Review changes
        </button>
      </footer>
    </>
  )
}

export function LanguageManager({
  locales,
  busy,
  wait,
}: {
  locales: string[]
  busy: boolean
  wait: (value: boolean) => void
}) {
  const [info, setInfo] = useState<LanguageInfo>()
  const [rows, setRows] = useState<CatalogRow[]>()
  const [adding, add] = useState(false)
  const [fallbacks, setFallbacks] = useState<Record<string, string>>()
  const [plan, review] = useState<LanguageReview>()
  const [error, fail] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([languageSettings.state('info'), listCatalog()])
      .then(([state, entries]) => {
        if (active) {
          setInfo(state)
          setRows(entries)
        }
      })
      .catch((reason: Error) => {
        if (active) fail(reason.message)
      })
    return () => {
      active = false
    }
  }, [])
  async function run(action: 'review' | 'apply' | 'keep' | 'undo', value: Selection) {
    wait(true)
    fail('')
    try {
      if (action === 'review') review(await languageSettings.review(value))
      else {
        if (typeof value === 'string') setInfo(await languageSettings.state(action, value))
        review(undefined)
        add(false)
        setFallbacks(undefined)
      }
    } catch (reason) {
      fail(reason instanceof Error ? reason.message : 'Language update failed.')
      if (action === 'apply') review(undefined)
    } finally {
      wait(false)
    }
  }
  const pending = info?.pending
  return (
    <div role="region" className="language-manager" aria-label="Project languages" aria-busy={busy}>
      {pending ? (
        <>
          <h3>{pending.action ? labels[pending.action] : 'Language added'}</h3>
          {pending.action !== 'fallback' && <LanguageLabel code={pending.code} />}
          <p>
            Keep this change and restart Studio and Next.js to load the updated language settings.
            Undo is available until you keep changes or edit the generated files.
          </p>
          <footer>
            <button type="button" disabled={busy} onClick={() => run('undo', pending.id)}>
              Undo changes
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => run('keep', pending.id)}
            >
              Keep changes
            </button>
          </footer>
        </>
      ) : plan?.id === null ? (
        <>
          <h3>Manual integration</h3>
          <LanguageLabel code={plan.code} />
          <p>These steps are for the current app. Studio will not write any files.</p>
          <ol className="language-steps">
            {plan.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <footer>
            <button type="button" onClick={() => review(undefined)}>
              Back
            </button>
          </footer>
        </>
      ) : plan ? (
        <>
          <h3>Review changes</h3>
          {plan.changes ? (
            <ul className="language-steps">
              {Object.entries(plan.changes).map(([code, target]) => (
                <li key={code}>
                  {code} → {target ?? 'None'}
                </li>
              ))}
            </ul>
          ) : (
            <LanguageLabel code={plan.code} />
          )}
          <p>
            {plan.action === 'fallback'
              ? 'Missing and blank messages follow these links. Catalog entries stay unchanged.'
              : plan.action === 'archive'
                ? 'This removes the language from preview and active selection. All catalogs are retained. Check previously published URLs.'
                : plan.action === 'activate'
                  ? 'This enables the language in the app with its saved catalogs. Check translations before deploying.'
                  : plan.action === 'draft'
                    ? plan.copyFrom
                      ? 'Copy ' +
                        plan.copyFrom +
                        ' into a Studio-only draft. Copied messages will be marked Needs review.'
                      : 'Create empty catalogs for a Studio-only draft.'
                    : 'This enables the language with empty catalogs. Existing translations and the default language stay unchanged.'}
          </p>
          {plan.readiness && <ActivationReadiness report={plan.readiness} />}
          {plan.files.map((file) => (
            <details key={file.path}>
              <summary>
                {file.action} <code>{file.path}</code>
              </summary>
              <FileDiff file={file} />
            </details>
          ))}
          <footer>
            <button type="button" disabled={busy} onClick={() => review(undefined)}>
              Back
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => run('apply', plan.id)}
            >
              Apply changes
            </button>
          </footer>
        </>
      ) : fallbacks && info ? (
        <FallbackEditor
          locales={locales}
          drafts={info.drafts ?? []}
          links={info.fallbacks ?? {}}
          next={fallbacks}
          change={setFallbacks}
          busy={busy}
          back={() => {
            setFallbacks(undefined)
            fail('')
          }}
          review={(changes) => run('review', { action: 'fallback', changes })}
        />
      ) : adding ? (
        <LanguagePicker
          archived={info?.archived ?? []}
          manual={!!info?.manual}
          locales={locales}
          busy={busy}
          back={() => {
            add(false)
            fail('')
          }}
          onReview={(code) => run('review', code)}
        />
      ) : info && rows ? (
        <LanguageList
          locales={locales}
          busy={busy}
          onReview={(selection) => run('review', selection)}
          info={info}
          rows={rows}
          onAdd={() => add(true)}
          onFallbacks={() => setFallbacks(info.fallbacks ?? {})}
        />
      ) : (
        !error && <p role="status">Loading languages…</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
