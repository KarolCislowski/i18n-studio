import { useEffect, useState } from 'react'
import { Check, Plus } from 'lucide-react'
import { languageSettings, listCatalog, type CatalogRow } from '../../shared/catalog'
import { localeCode } from '../../shared/localeCode'
import FileDiff from '../../shared/FileDiff'
import { coverage, describeLanguage, languageOptions } from './languages'
import type { LanguageInfo, LanguageReview } from '../../../server/languageManager'
import './languages.css'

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
}: {
  locales: string[]
  rows: CatalogRow[]
  info: LanguageInfo
  onAdd: () => void
}) {
  return (
    <>
      <div className="language-heading">
        <h3>Project languages ({locales.length})</h3>
        {(!info.reason || info.manual) && (
          <button type="button" className="primary" onClick={onAdd}>
            <Plus size={15} /> {info.manual ? 'Plan language' : 'Add language'}
          </button>
        )}
      </div>
      <p>Coverage counts nonblank translations across all catalog keys.</p>
      <ul className="language-list">
        {locales.map((code) => {
          const { count, total, percent } = coverage(rows, code)
          return (
            <li key={code}>
              <LanguageLabel code={code} />
              {code === info.defaultLocale && <span className="default-language">Default</span>}
              <span className="language-coverage">
                {code === info.added ? (
                  'Restart required'
                ) : percent === null ? (
                  'No keys'
                ) : (
                  <>
                    {count} / {total} · {percent}%
                    <progress aria-label={code + ' catalog coverage'} value={count} max={total} />
                  </>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {info.reason && <p role="status">{info.reason}</p>}
    </>
  )
}

function LanguagePicker({
  manual,
  locales,
  busy,
  onReview,
  back,
}: {
  locales: string[]
  manual: boolean
  busy: boolean
  onReview: (code: string) => void
  back: () => void
}) {
  const [query, search] = useState('')
  const [code, select] = useState('')
  const options = languageOptions(query, locales)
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
      <p>
        {manual
          ? 'Review manual steps for this language. Studio will not write files.'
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
          onClick={() => onReview(code)}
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
  async function run(action: 'review' | 'apply' | 'keep' | 'undo', value: string) {
    wait(true)
    fail('')
    try {
      if (action === 'review') review(await languageSettings.review(value))
      else {
        setInfo(await languageSettings.state(action, value))
        review(undefined)
        add(false)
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
          <h3>Language added</h3>
          <LanguageLabel code={pending.code} />
          <p>
            Keep this change and restart Studio and Next.js to load the new language. Undo is
            available until you keep changes or edit the generated files.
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
          <LanguageLabel code={plan.code} />
          <p>
            This enables the language with empty catalogs. Existing translations and the default
            language stay unchanged.
          </p>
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
      ) : adding ? (
        <LanguagePicker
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
          locales={info.added ? [...locales, info.added] : locales}
          info={info}
          rows={rows}
          onAdd={() => add(true)}
        />
      ) : (
        !error && <p role="status">Loading languages…</p>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
