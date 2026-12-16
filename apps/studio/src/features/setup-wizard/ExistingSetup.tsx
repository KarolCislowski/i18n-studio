import { useState } from 'react'
import type { setupChanges } from '../../../server/setup/changes'
import { request, type Session } from './setupRequest'
import { languageName, parseLanguages } from './languages'
import FileDiff from './FileDiff'

type Service = ReturnType<typeof setupChanges>
type Inspection = ReturnType<Service['existing']>
type Preview = ReturnType<Service['maintenance']>
type Props = Session & { busy: boolean; onApply: (id: string) => void }

export default function ExistingSetup(props: Props) {
  const [result, setResult] = useState<Inspection>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  async function inspect(selection?: Inspection['catalogs'][number]) {
    setLoading(true)
    setError('')
    try {
      if (selection) {
        await request(props, 'connect', selection)
        window.location.assign('/studio')
      } else {
        setResult(undefined)
        setResult(await request(props, 'existing', {}))
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <section className="file-preview existing-setup" aria-label="Existing translations">
      <strong>Already using translations?</strong>
      <p>
        Find JSON catalogs or check a saved installation for missing files. Checking leaves your
        project unchanged.
      </p>
      <button type="button" disabled={loading || props.busy} onClick={() => inspect()}>
        Check existing setup
      </button>
      {error && <p role="alert">{error}</p>}
      {result &&
        (result.installation ? (
          <Maintenance {...props} installation={result.installation} />
        ) : (
          <>
            {result.catalogs.length ? (
              <p>
                Choose the files Studio can edit for this CLI session. Saving a translation updates
                the original JSON. Routing and application code stay unchanged.
              </p>
            ) : (
              <p>
                No compatible catalogs found. Look for files like messages/en.json or configure your
                project for Studio manually.
              </p>
            )}
            {result.catalogs.map((row) => (
              <div key={row.directory}>
                <button disabled={loading || props.busy} type="button" onClick={() => inspect(row)}>
                  Connect {row.directory}
                </button>
                <p>{row.locales.join(', ')}</p>
              </div>
            ))}
            {result.skipped.length > 0 && (
              <p className="warning">
                Check language filenames, links, ICU messages and directory size in{' '}
                {result.skipped.join(', ')}.
              </p>
            )}
          </>
        ))}
    </section>
  )
}

function Maintenance({
  installation,
  token,
  revision,
  busy,
  onApply,
}: Props & { installation: NonNullable<Inspection['installation']> }) {
  const [extra, setExtra] = useState('')
  const [locale, setLocale] = useState(installation.defaultLocale)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<Preview>()
  const [confirmed, confirm] = useState(false)
  const { locales, invalid } = parseLanguages(installation.defaultLocale, extra)
  const add = locales.filter((code) => !installation.locales.includes(code))
  const choices = [...installation.locales, ...add]
  const selected = choices.includes(locale) ? locale : installation.defaultLocale
  const changed =
    selected !== installation.defaultLocale || add.length > 0 || installation.missing.length > 0
  function reset() {
    setPreview(undefined)
    setError('')
    confirm(false)
  }
  async function review() {
    reset()
    setLoading(true)
    try {
      setPreview(
        await request({ token, revision }, 'maintenance', { defaultLocale: selected, add }),
      )
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <fieldset
      disabled={busy || loading}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
      }}
    >
      <legend>Manage generated setup</legend>
      <p>
        Current languages: {installation.locales.join(', ')}. Default: {installation.defaultLocale}.
      </p>
      {installation.missing.length > 0 && (
        <>
          <strong>Missing files</strong>
          {installation.missing.map((path) => (
            <p key={path}>
              <code>{path}</code>
            </p>
          ))}
          {installation.missing.some((path) => path.endsWith('.json')) && (
            <p className="warning">
              Repair creates empty JSON files. Restore translations from a backup if available.
            </p>
          )}
        </>
      )}
      <div className="fields">
        {installation.canAdd ? (
          <label>
            Add language codes
            <input
              placeholder="sv, de"
              value={extra}
              onChange={(e) => {
                reset()
                setExtra(e.target.value)
              }}
            />
          </label>
        ) : (
          <p>Adding languages requires a manual review of routing or profile storage.</p>
        )}
        <label>
          New default language
          <select
            value={selected}
            onChange={(e) => {
              reset()
              setLocale(e.target.value)
            }}
          >
            {choices.map((code) => (
              <option key={code} value={code}>
                {languageName(code)} ({code})
              </option>
            ))}
          </select>
        </label>
      </div>
      {add.length > 0 && (
        <p>New languages start with empty catalogs. Add translations before publishing.</p>
      )}
      {installation.routed && selected !== installation.defaultLocale && (
        <p className="warning">
          Check redirects, unprefixed URLs and published links before changing the default.
        </p>
      )}
      {invalid.length > 0 && <p role="alert">Check these language codes: {invalid.join(', ')}.</p>}
      <button type="button" disabled={!changed || !!invalid.length} onClick={review}>
        Review setup updates
      </button>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <>
          {preview.files.map((file) => (
            <details key={file.path}>
              <summary>
                <span>{file.action}</span>
                <code>{file.path}</code>
              </summary>
              <FileDiff file={file} />
            </details>
          ))}
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => confirm(e.target.checked)}
            />{' '}
            I reviewed the setup updates
          </label>
          <button
            type="button"
            className="primary"
            disabled={!confirmed}
            onClick={() => onApply(preview.id)}
          >
            Apply setup updates
          </button>
        </>
      )}
    </fieldset>
  )
}
