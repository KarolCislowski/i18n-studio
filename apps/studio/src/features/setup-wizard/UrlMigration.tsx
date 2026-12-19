import { useState } from 'react'
import type { MigrationReview } from '../../../server/setup/urlMigration'
import type { SetupPolicy } from './integrationPlan'
import type { RouteRule } from './routeRules'
import type { UrlOptions } from './urlPath'
import FileDiff from '../../shared/FileDiff'

export default function UrlMigration({
  policy,
  token,
  revision,
  busy,
  onApply,
}: {
  policy: SetupPolicy & UrlOptions & { routeRules?: RouteRule[] }
  token: string
  revision: string
  busy: boolean
  onApply: (id: string) => void
}) {
  const mixed = !!policy.routeRules
  const [review, setReview] = useState<MigrationReview>()
  const [loading, setLoading] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')
  async function prepare() {
    setReview(undefined)
    setError('')
    setConfirmed(false)
    setLoading(true)
    const { strategy, locales, defaultLocale, prefix, domains, slugs, siteDomain, basePath } =
      policy
    try {
      const response = await fetch('/api/setup/migration', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Studio-Session': token,
          'X-Studio-Revision': revision,
        },
        body: JSON.stringify({
          ...(mixed
            ? {
                routeRules: policy.routeRules,
                profileLookup: policy.profileLookup,
                profileWriter: policy.profileWriter,
              }
            : {}),
          features: policy.features,
          livePreview: policy.livePreview,
          launch: policy.launch,
          viewPaths: policy.viewPaths,
          strategy,
          locales,
          defaultLocale,
          prefix,
          domains,
          slugs,
          siteDomain,
          basePath,
        }),
      })
      if (!response.ok) throw Error()
      setReview(await response.json())
    } catch {
      setError('Could not prepare the migration. Reload the wizard to refresh the project.')
    } finally {
      setLoading(false)
    }
  }
  const id = review?.id
  return (
    <section className="migration">
      <h2>{mixed ? 'Route integration' : 'File migration'}</h2>
      {mixed && (
        <p>
          Keep pages in place. Add a proxy and resolve language on each request. Use full page
          navigation between policies. Connect session, organization and custom sources in
          routeContext.ts after keeping changes.
        </p>
      )}
      <p>
        Check whether this project supports automatic migration. Reviewing changes leaves the
        project untouched.
      </p>
      <button type="button" disabled={busy || loading} onClick={prepare}>
        {loading ? 'Checking files…' : mixed ? 'Review route integration' : 'Review file migration'}
      </button>
      {error && <p role="alert">{error}</p>}
      {review?.reason && <p className="warning">{review.reason}</p>}
      {review && id && (
        <>
          {!mixed && <h3>Move pages and localize the root layout</h3>}
          {review.moves.map((move) => (
            <p key={move.from}>
              <code>{move.from}</code> → <code>{move.to}</code>
            </p>
          ))}
          <h3>Generated files</h3>
          {review.files.some((file) => file.summary) && (
            <p>
              Custom file updates are summarized here. Review local files before keeping changes.
            </p>
          )}
          {review.files.map((file) => (
            <details key={file.path}>
              <summary>
                <span>{file.before || file.summary ? 'Update' : 'Create'}</span>
                <code>{file.path}</code>
              </summary>
              <FileDiff
                file={{ ...file, action: file.before || file.summary ? 'Update' : 'Create' }}
              />
            </details>
          ))}
          {mixed ? (
            <p>
              Review the root layout and all new files. Confirm that any linked profile functions
              authorize the current session. Without an adapter, profile and organization data are
              unavailable. Keep changes before editing files.
            </p>
          ) : (
            <p>
              Keep a version control checkpoint. Local undo history includes the full source of
              moved pages.{' '}
              {policy.siteDomain ? (
                <>
                  Use <code>getAlternates</code> in each page’s <code>generateMetadata</code> to
                  publish canonical and language links.
                </>
              ) : (
                'Add a site domain to generate a metadata helper.'
              )}{' '}
              Review existing links and use the generated navigation helpers when switching
              languages. Save translation edits after keeping the migration. Editing a migrated file
              blocks undo.
            </p>
          )}
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{' '}
            {mixed
              ? 'I reviewed the generated route files'
              : 'I reviewed the file moves and generated code'}
          </label>
          <button
            className="primary"
            type="button"
            disabled={busy || !confirmed}
            onClick={() => {
              setConfirmed(false)
              onApply(id)
            }}
          >
            {mixed ? 'Apply route rules' : 'Apply URL migration'}
          </button>
        </>
      )}
    </section>
  )
}
