import { HelpLink } from '../../shared/HelpLink'
import type { ReadinessReport } from '../../../server/setup/activationReadiness'
import { ResultPages } from '../../shared/ResultPages'

const labels = {
  missing: 'Missing or blank',
  icu: 'Invalid ICU',
  mismatches: 'Variables and tags',
  reference: 'Source issues',
  needsReview: 'Needs review',
  unreviewed: 'Unreviewed',
}
function routing(routes: ReadinessReport['routes']) {
  if (routes.strategy !== 'url')
    return (
      (routes.strategy === 'profile' ? 'Profile preference' : 'Browser preference') +
      ' · URLs stay unchanged.'
    )
  return (
    'URL prefixes (' +
    routes.prefix +
    ') · Checked ' +
    routes.pages +
    (routes.pages === 1 ? ' page' : ' pages') +
    ', public assets and the generated proxy. Verify custom redirects separately.'
  )
}
export function ActivationReadiness({ report }: { report: ReadinessReport }) {
  const { total, approved, filled, issues, routes } = report
  const flags = Object.values(issues).some((group) => group.length)
  return (
    <section className="activation-report" aria-label="Activation readiness">
      <h4>Activation readiness</h4>
      <HelpLink topic="activation" />
      {total ? (
        <>
          <div className="activation-counts">
            <strong>
              {filled} / {total} translated
            </strong>
            <span>
              {approved} / {total} approved
            </span>
          </div>
          <progress aria-label="Translation coverage" value={filled} max={total} />
          <small>Shared and feature catalogs. Fallbacks do not count.</small>
        </>
      ) : (
        <p>No catalog keys to check yet.</p>
      )}
      <p>{routing(routes)}</p>
      {flags ? (
        <p>Review these keys before rollout. You can still activate this language.</p>
      ) : (
        total > 0 && <p>No issues found in the checked catalogs.</p>
      )}
      {Object.entries(labels).map(([id, label]) => {
        const rows = issues[id as keyof typeof issues]
        return (
          rows.length > 0 && (
            <details key={id}>
              <summary>
                {label} ({rows.length})
              </summary>
              <ResultPages rows={rows} label="keys">
                {({ key, detail }) => (
                  <div key={key} className="activation-key">
                    <code>{key}</code>
                    {detail && <small>{detail}</small>}
                  </div>
                )}
              </ResultPages>
            </details>
          )
        )
      })}
    </section>
  )
}
