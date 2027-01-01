import { useState } from 'react'
import type { ProjectReport } from '../../../server/setup/analyze'
import FileDiff from '../../shared/FileDiff'
import { reactRequirements } from './reactRequirements'
import { request, type Session } from './setupRequest'
import { useRouteInventory } from './useRouteInventory'
import { useViewSelection, ViewSelection } from './ViewSelection'
import { isLocalViewPath } from '../../shared/viewPath'

export function FrameworkChoice({
  report,
  value,
  onChange,
  refresh,
  busy,
}: {
  report: ProjectReport
  value: string
  onChange: (value: string) => void
  refresh: () => void
  busy: boolean
}) {
  const [runtime, setRuntime] = useState('use-intl')
  const choose = !report.libraries.length && !report.studio && report.workspaceRole !== 'root'
  const native = choose && runtime === 'react-i18next'
  const issue = reactRequirements(report)
  const manager = report.manager.toLowerCase()
  const install = manager === 'yarn' || manager === 'pnpm' ? manager + ' add' : 'npm install'
  if (report.framework === 'next' && !report.vite) return null
  return (
    <>
      <label>
        Application framework
        <select value={value} disabled={busy} onChange={(event) => onChange(event.target.value)}>
          <option value="">Select a framework</option>
          <option value="react">React + Vite</option>
          <option value="next">Next.js</option>
        </select>
      </label>
      <p>
        React {report.react ?? 'not found'} · Vite {report.vite ?? 'not found'} · Next.js{' '}
        {report.next ?? 'not found'}
        {report.viteScript ? ' · Vite dev script' : ''}
      </p>
      {!value && (
        <p className="warning">Check the dependencies and choose the framework for this app.</p>
      )}
      {value === 'react' && (
        <section className="file-preview">
          <h2>React + Vite</h2>
          <p>Translation libraries · {report.libraries.join(', ') || 'None detected'}</p>
          {choose && (
            <label>
              Translation runtime
              <select
                disabled={busy}
                value={runtime}
                onChange={(event) => setRuntime(event.target.value)}
              >
                <option value="use-intl">use-intl</option>
                <option value="react-i18next">react-i18next</option>
              </select>
            </label>
          )}
          {report.i18next === 'paired' && !issue && (
            <p>
              Detected react-i18next with i18next.{' '}
              {report.nativeSetup?.mode === 'existing'
                ? 'Keep the existing provider, languages and resource files.'
                : 'Create a provider and local JSON resources.'}
            </p>
          )}
          {!report.i18next && !native && (
            <p>
              Setup adds a use-intl provider to src/main.tsx and a preview plugin to vite.config.ts.
              Review every file before applying. Package files stay unchanged.
            </p>
          )}
          {issue && (
            <p className="warning">
              {native && report.studioDependency
                ? 'Install both packages in this app, then check dependencies again.'
                : issue}
            </p>
          )}
          {choose && (
            <>
              <p>
                Run this command in the application workspace. Setup leaves package files and
                lockfiles unchanged.
              </p>
              <pre>
                {install} {native ? 'i18next@^25 react-i18next@^16' : 'use-intl@^4'}
              </pre>
            </>
          )}
          <button type="button" disabled={busy} onClick={refresh}>
            Check dependencies again
          </button>
        </section>
      )}
    </>
  )
}

type Review = { id: string; files: { path: string; from?: string; to: string }[] }
export function ReactReview({
  session,
  report,
  locales,
  busy,
  apply,
}: {
  session: Session
  report: ProjectReport
  locales: string[]
  busy: boolean
  apply: (id: string) => void
}) {
  const scan = useRouteInventory(session.token, session.revision, true, 'react')
  const [manual, setManual] = useState<{ name: string; path: string }[]>([])
  const selection = useViewSelection(
    scan.inventory,
    { defaultLocale: locales[0] ?? 'en', launch: { appPort: 5173, studioPort: 4400 } },
    !!manual.length,
  )
  const [review, setReview] = useState<Review>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const disabled = busy || loading
  const paths = selection.paths
  const invalid =
    manual.some((item) => !item.name.trim() || !isLocalViewPath(item.path)) ||
    new Set([...paths, ...manual.map((item) => item.path)]).size !== paths.length + manual.length
  async function preview() {
    setLoading(true)
    setError('')
    try {
      setReview(await request(session, 'react-review', { locales, paths, manual }))
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Check the CLI and try the preview again.',
      )
    } finally {
      setLoading(false)
    }
  }
  return (
    <section className="file-preview">
      <h2>React + Vite · {locales.join(', ')}</h2>
      <p>
        Preview at localhost:5173 with Studio on port 4400. Keep{' '}
        {report.nativeSetup ? 'i18next 25 and react-i18next 16' : 'use-intl 4'} in dependencies.
      </p>
      {report.nativeSetup && (
        <p>
          Apply to {report.name} only. Keep package.json and the workspace lockfile unchanged.{' '}
          {report.nativeSetup.mode === 'existing'
            ? 'Keep the existing initialization and imported catalogs.'
            : 'Create the translation namespace.'}
        </p>
      )}
      {review ? (
        <>
          {review.files.map(({ path, from, to }) => {
            const action = from === undefined ? 'Create' : 'Update'
            return (
              <details key={path}>
                <summary>
                  <span>{action}</span>
                  <code>{path}</code>
                </summary>
                <FileDiff
                  file={{ action, ...(from !== undefined ? { before: from } : {}), content: to }}
                />
              </details>
            )
          })}
          <footer>
            <button type="button" disabled={disabled} onClick={() => setReview(undefined)}>
              Edit views
            </button>
            <button
              type="button"
              className="primary"
              disabled={disabled}
              onClick={() => apply(review.id)}
            >
              Apply changes
            </button>
          </footer>
        </>
      ) : (
        <>
          <ViewSelection scan={scan} selection={selection} busy={disabled} />
          {manual.map((item, index) => (
            <div className="view-row" key={index}>
              {(['name', 'path'] as const).map((field) => (
                <label key={field}>
                  View {field}
                  <input
                    value={item[field]}
                    disabled={disabled}
                    onChange={(event) =>
                      setManual(
                        manual.map((row, i) =>
                          i === index ? { ...row, [field]: event.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <button
                type="button"
                disabled={disabled}
                onClick={() => setManual(manual.filter((_, i) => i !== index))}
              >
                Remove view
              </button>
            </div>
          ))}
          {invalid && (
            <p role="alert">Use a name and a unique local path starting with / for each view.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <footer>
            <button
              type="button"
              disabled={disabled}
              onClick={() => setManual([...manual, { name: '', path: '' }])}
            >
              Add manual view
            </button>
            <button
              type="button"
              className="primary"
              disabled={disabled || invalid || !scan.inventory || !!selection.error}
              onClick={preview}
            >
              {loading ? 'Checking files…' : 'Preview files'}
            </button>
          </footer>
        </>
      )}
    </section>
  )
}
