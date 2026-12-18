import { MigrationProgress } from './MigrationProgress'
import { migration, migrationGroup, type MigrationGroup, type MigrationScope } from './migration'
import { LanguageCards, type LanguageGroup } from './LanguageCards'
import { useMemo, useState } from 'react'
import { languageName, locales } from '../../shared/languages'
import { scannedCandidate } from '../../shared/catalog'
import { Results, type Item } from './Results'
import { coverage, sourceGroups } from '../../shared/health'
import type { Snapshot } from './useHealth'
import type { Actions } from './index'

type Props = {
  data: Snapshot
  actions: Actions
  close: () => void
  busy: boolean
  wait: (busy: boolean) => void
}
type Group = MigrationGroup | LanguageGroup | 'unused' | 'hardcoded' | 'excluded' | 'repeated'
const labels = {
  ready: 'Ready to translate',
  manual: 'Needs manual review',
  omitted: 'Excluded occurrences',
  missing: 'Missing translations',
  icu: 'ICU errors',
  mismatches: 'Variable and tag differences',
  unused: 'Possibly unused',
  hardcoded: 'Hardcoded text',
  excluded: 'Excluded text',
  repeated: 'Repeated phrases',
}

export function Dashboard({ data: { rows, usage, copy }, actions, close, busy, wait }: Props) {
  const { languages, unused } = useMemo(() => coverage(rows, locales, usage?.keys), [rows, usage])
  const [items, setItems] = useState(copy?.items ?? [])
  const { hardcoded, excluded, repeated } = useMemo(() => sourceGroups(items), [items])
  const partial = !!(
    copy?.skipped ||
    usage?.skipped ||
    copy?.limited ||
    copy?.scanned !== usage?.scanned
  )
  const report = useMemo(
    () =>
      copy && usage
        ? migration(items, usage.keys, copy.workspacePaths, partial, actions.preview)
        : undefined,
    [items, usage, copy, partial, actions.preview],
  )
  const [scopeId, setScope] = useState('all')
  const scope = report?.find(scopeId)
  const [group, show] = useState<Group>('missing')
  const [locale, select] = useState(locales.includes(actions.locale) ? actions.locale : locales[0]!)
  const [query, filter] = useState('')
  const [error, fail] = useState('')
  const [message, notify] = useState('')
  const current = languages.find((l) => l.locale === locale) ?? languages[0]!
  function choose(next: Group, code = locale) {
    select(code)
    show(next)
    filter('')
    fail('')
    notify('')
  }
  function changeScope(next: MigrationScope) {
    setScope(next.id)
    choose(next.ready ? 'ready' : next.manual ? 'manual' : next.excluded ? 'omitted' : 'ready')
  }
  function exit(action: () => void) {
    close()
    action()
  }
  async function update(item: Item, create = false) {
    wait(true)
    fail('')
    notify('')
    try {
      if (create) {
        const candidate = await scannedCandidate(item.id)
        exit(() => actions.add(candidate))
      } else {
        await actions.exclude(item.occurrence, !item.excluded)
        setItems((previous) =>
          previous.map((i) =>
            i.occurrence === item.occurrence ? { ...i, excluded: !item.excluded } : i,
          ),
        )
        notify(item.excluded ? 'Restored for translation.' : 'Excluded from translation.')
      }
    } catch (e) {
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  const search = query.trim().toLowerCase()
  const matches = (value: string) => value.toLowerCase().includes(search)
  const issues = group === 'icu' || group === 'mismatches' ? current[group] : []
  const details = new Map(issues.map((issue) => [issue.row.key, issue]))
  const keyRows =
    group === 'missing' ? current.missing : group === 'unused' ? unused : issues.map((i) => i.row)
  const keys = keyRows.filter((row) => matches(row.key))
  const migrating = group === 'ready' || group === 'manual' || group === 'omitted'
  const candidates = (
    migrating
      ? items.filter(
          (item) => migrationGroup(item) === group && report?.contains(scope?.id ?? 'all', item),
        )
      : group === 'hardcoded'
        ? hardcoded
        : group === 'excluded'
          ? excluded
          : []
  ).filter((i) => matches([i.path, i.component, i.role, i.kind, i.text].join(' ')))
  const phrases = group === 'repeated' ? repeated.filter(([text]) => matches(text)) : []
  const counts = {
    hardcoded: hardcoded.length,
    repeated: repeated.length,
    unused: unused.length,
    excluded: excluded.length,
  }
  return (
    <>
      <p>
        Coverage counts nonblank translations across {current.total} keys
        {usage ? ' in catalogs and direct references' : ' in catalogs'}.
      </p>
      <LanguageCards
        languages={languages}
        active={locale + ':' + group}
        busy={busy}
        choose={choose}
      />
      {copy && usage && (
        <>
          <h3>Project sources</h3>
          <p>
            {copy.scanned} files scanned · {usage.dynamic.length} dynamic references ·{' '}
            {copy.ignoredDirectories} ignored directories
          </p>
          {partial ? (
            <p role="alert">
              Partial results. Skipped text entries: {copy.skipped}. Skipped usage entries:{' '}
              {usage.skipped}.{' '}
              {copy.scanned !== usage.scanned &&
                'File counts differ. Scan again after edits finish.'}
            </p>
          ) : null}
          <div className="health-groups">
            {(Object.keys(counts) as (keyof typeof counts)[]).map((id) => (
              <button
                type="button"
                key={id}
                disabled={busy}
                aria-pressed={group === id}
                onClick={() => choose(id)}
              >
                {labels[id]} <b>{counts[id]}</b>
              </button>
            ))}
          </div>
        </>
      )}
      {report && scope && (
        <MigrationProgress
          report={report}
          scope={scope}
          active={group}
          busy={busy}
          partial={partial}
          select={changeScope}
          choose={choose}
        />
      )}
      <h3>
        {labels[group]}
        {migrating && scope && scope.id !== 'all' && ' · ' + scope.name}
        {['missing', 'icu', 'mismatches', 'unused'].includes(group) && ' · ' + languageName(locale)}
      </h3>
      {group === 'unused' && (
        <p>
          No direct references found. Check custom wrappers and external consumers before changing a
          key.
        </p>
      )}
      <input
        type="search"
        aria-label="Filter health results"
        placeholder={
          group === 'repeated'
            ? 'Filter phrases'
            : migrating || group === 'hardcoded' || group === 'excluded'
              ? 'Text, file or component'
              : 'Filter keys'
        }
        value={query}
        onChange={(e) => filter(e.target.value)}
      />
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      <Results
        key={JSON.stringify([group, locale, query, scopeId])}
        keys={keys}
        candidates={candidates}
        phrases={phrases}
        search={search}
        locale={locale}
        details={details}
        busy={busy}
        edit={(row, code) => exit(() => actions.edit(row, code))}
        repeat={(text) => exit(() => actions.repeat(text))}
        update={update}
      />
    </>
  )
}
