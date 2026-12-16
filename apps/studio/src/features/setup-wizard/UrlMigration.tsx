import { useState } from 'react'
import type { MigrationReview } from '../../../server/setup/urlMigration'
import type { LanguagePolicy } from './resolveLanguage'
import type { UrlOptions } from './urlPath'
import FileDiff from './FileDiff'

export default function UrlMigration({
  policy,
  token,
  revision,
  busy,
  onApply,
}: {
  policy: LanguagePolicy & UrlOptions
  token: string
  revision: string
  busy: boolean
  onApply: (id: string) => void
}) {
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
      <h2>File migration</h2>
      <p>
        Check whether this project supports automatic migration. Reviewing changes leaves the
        project untouched.
      </p>
      <button type="button" disabled={busy || loading} onClick={prepare}>
        {loading ? 'Checking files…' : 'Review file migration'}
      </button>
      {error && <p role="alert">{error}</p>}
      {review?.reason && <p className="warning">{review.reason}</p>}
      {review && id && (
        <>
          <h3>Move pages and replace the root layout</h3>
          {review.moves.map((move) => (
            <p key={move.from}>
              <code>{move.from}</code> → <code>{move.to}</code>
            </p>
          ))}
          <h3>Generated files</h3>
          {review.files.map((file) => (
            <details key={file.path}>
              <summary>
                <span>{file.before ? 'Update' : 'Create'}</span>
                <code>{file.path}</code>
              </summary>
              <FileDiff file={{ ...file, action: file.before ? 'Update' : 'Create' }} />
            </details>
          ))}
          <p>
            Keep a version control checkpoint. Local undo history includes the full source of moved
            pages.{' '}
            {policy.siteDomain ? (
              <>
                Use <code>getAlternates</code> in each page’s <code>generateMetadata</code> to
                publish canonical and language links.
              </>
            ) : (
              'Add a site domain to generate a metadata helper.'
            )}{' '}
            Review existing links and use the generated navigation helpers when switching languages.
            Save translation edits after keeping the migration. Editing a migrated file blocks undo.
          </p>
          <label>
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(event) => setConfirmed(event.target.checked)}
            />{' '}
            I reviewed the file moves and generated code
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
            Apply URL migration
          </button>
        </>
      )}
    </section>
  )
}
