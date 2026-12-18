import { ArrowRight } from 'lucide-react'
import type { migration, MigrationGroup, MigrationScope } from './migration'
import './migration.css'

type Props = {
  report: ReturnType<typeof migration>
  scope: MigrationScope
  partial: boolean
  busy: boolean
  active: string
  select: (scope: MigrationScope) => void
  choose: (group: MigrationGroup) => void
}

function option(scope: MigrationScope) {
  return (
    <option key={scope.id} value={scope.id}>
      {scope.name} · {scope.percent === null ? '' : scope.percent + '% · '}
      {scope.ready + scope.manual} remaining
    </option>
  )
}

export function MigrationProgress({ report, scope, partial, busy, active, select, choose }: Props) {
  const { linked, ready, manual, excluded, percent } = scope
  const total = linked + ready + manual
  const live = scope.id === 'preview'
  return (
    <section className="migration" aria-label="Migration progress">
      <div className="migration-header">
        <h3>Migration progress</h3>
        <select
          aria-label="Migration scope"
          disabled={busy}
          value={scope.id}
          onChange={(event) => {
            const id = event.target.value
            select(report.find(id))
          }}
        >
          {option(report.total)}
          {report.preview && option(report.preview)}
          <optgroup label="Workspaces">{report.workspaces.map(option)}</optgroup>
          {!!report.pages.length && (
            <optgroup label="App Router pages">{report.pages.map(option)}</optgroup>
          )}
        </select>
      </div>
      <div className="migration-header">
        <strong>
          {live
            ? linked + ' visible keys'
            : percent === null
              ? partial
                ? 'Partial scan'
                : 'No active occurrences'
              : percent + '%'}
        </strong>
        <span>
          {!live && linked + ' linked · '}
          {ready + manual} remaining
        </span>
      </div>
      {percent !== null && <progress aria-label="Linked occurrences" value={linked} max={total} />}
      <p>
        {live
          ? 'Counts distinct keys and marked source occurrences in this preview. Unverified rendered text is omitted.'
          : 'Counts direct translation calls and active text occurrences. Dynamic references and exclusions stay outside the calculation.'}
      </p>
      {scope.id.startsWith('/') && (
        <p>Page files only. Shared components and layouts count toward the application total.</p>
      )}
      <div className="migration-actions">
        <button
          type="button"
          disabled={busy || !ready}
          onClick={() => choose('ready')}
          aria-pressed={active === 'ready'}
        >
          Continue migration <b>{ready}</b>
          <ArrowRight size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={busy || !manual}
          onClick={() => choose('manual')}
          aria-pressed={active === 'manual'}
        >
          Needs manual review <b>{manual}</b>
        </button>
        <button
          type="button"
          disabled={busy || !excluded}
          onClick={() => choose('omitted')}
          aria-pressed={active === 'omitted'}
        >
          Excluded occurrences <b>{excluded}</b>
        </button>
      </div>
    </section>
  )
}
