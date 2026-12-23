import type { RouteScan } from './useRouteInventory'
import UrlMigration from './UrlMigration'
import type { RouteRule } from './routeRules'
import { dependencyPlan } from './dependencyPlan'
import DependencyReview from './DependencyReview'
import RoutePreview from './RoutePreview'
import type { ProjectReport } from '../../../server/setup/analyze'
import FilePreview from './FilePreview'
import { downloadJson } from '../../shared/downloadJson'
import LanguageSimulator from './LanguageSimulator'
import type { SetupPolicy } from './integrationPlan'
import { strategies } from './strategies'
import { Download } from 'lucide-react'

type Plan = SetupPolicy & { sourceLocale: string; routeRules?: RouteRule[] }
export default function Review({
  scan,
  plan,
  onMigration,
  token,
  revision,
  report,
  busy,
  onRefresh,
  onInstall,
}: {
  scan: RouteScan
  token: string
  revision: string
  plan: Plan
  onMigration: (id: string) => void
  report: ProjectReport
  busy: boolean
  onInstall: () => void
  onRefresh: () => void
}) {
  const strategy = strategies.find((item) => item.id === plan.strategy)
  return (
    <>
      <p>
        This draft records your choices. Download it for review before integrating translations into
        your project.
      </p>
      <dl className="review">
        <div>
          <dt>Source language</dt>
          <dd>{plan.sourceLocale}</dd>
        </div>
        <div>
          <dt>Default language</dt>
          <dd>{plan.defaultLocale}</dd>
        </div>
        <div>
          <dt>Supported languages</dt>
          <dd>{plan.locales.join(', ')}</dd>
        </div>
        <div>
          <dt>{plan.routeRules ? 'Main strategy' : 'Language selection'}</dt>
          <dd>{strategy?.title}</dd>
        </div>
      </dl>
      {plan.features && (
        <p>
          Feature namespaces: {plan.features.join(', ')}. All other keys use the shared catalog.
        </p>
      )}
      <LanguageSimulator policy={plan} />
      <p>{strategy?.detail}</p>
      {plan.routeRules || plan.strategy === 'url' ? (
        <>
          {plan.routeRules ? (
            <UrlMigration
              key={revision + JSON.stringify([plan.viewPaths, plan.launch])}
              policy={plan}
              token={token}
              revision={revision}
              busy={busy}
              onApply={onMigration}
            />
          ) : (
            <RoutePreview
              scan={scan}
              policy={plan}
              token={token}
              revision={revision}
              busy={busy}
              onMigration={onMigration}
            />
          )}
          {!report.runtimeIntl && (
            <DependencyReview
              {...dependencyPlan(report)}
              busy={busy}
              onRefresh={onRefresh}
              onInstall={onInstall}
            />
          )}
        </>
      ) : (
        <FilePreview
          report={report}
          policy={plan}
          busy={busy}
          onInstall={onInstall}
          onRefresh={onRefresh}
        />
      )}
      <button
        className="primary"
        type="button"
        onClick={() => downloadJson('i18n-plan.json', { version: 1, ...plan })}
      >
        <Download /> Download plan
      </button>
    </>
  )
}
