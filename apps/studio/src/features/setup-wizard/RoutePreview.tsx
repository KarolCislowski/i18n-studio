import UrlMigration from './UrlMigration'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, FileDown, RefreshCw } from 'lucide-react'
import type { RouteInventory } from '../../../server/setup/routes'
import type { SetupPolicy } from './integrationPlan'
import { languageName } from './languages'
import type { UrlOptions } from './urlPath'
import { routePlan } from './routePlan'
import { downloadJson } from './downloadJson'
import { proxyPlan } from './proxyPlan'
import { ProxyPreview, PagePublishing } from './PublishingPreview'
import './routes.css'

const pageSize = 20
const labels = { prefix: 'Add prefix', review: 'Needs review', keep: 'Keep URL' }

export default function RoutePreview({
  policy,
  token,
  revision,
  busy,
  onMigration,
}: {
  policy: SetupPolicy & UrlOptions
  token: string
  revision: string
  busy: boolean
  onMigration: (id: string) => void
}) {
  const [inventory, setInventory] = useState<RouteInventory>()
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function scan() {
      setInventory(undefined)
      setError('')
      try {
        const response = await fetch('/api/setup/routes', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            'X-Studio-Session': token,
            'X-Studio-Revision': revision,
          },
          body: '{}',
        })
        if (!response.ok) throw Error()
        const result = await response.json()
        if (!controller.signal.aborted) setInventory(result)
      } catch {
        if (!controller.signal.aborted)
          setError('Could not scan routes. Check the CLI and reload the wizard.')
      }
    }
    void scan()
    return () => controller.abort()
  }, [token, revision, attempt])
  return (
    <section className="file-preview route-preview">
      <h2>URL migration preview</h2>
      <p>
        {policy.prefix === 'domain'
          ? 'Each language uses its own domain without a language prefix.'
          : policy.prefix === 'as-needed'
            ? `Omit the prefix for ${languageName(policy.defaultLocale)}. Prefix other languages and redirect redundant /${policy.defaultLocale} links.`
            : 'Every language gets a prefix, including the default.'}{' '}
        This preview does not move files or create redirects.
      </p>
      {error && <p role="alert">{error}</p>}
      {!inventory && !error && <p role="status">Scanning App Router routes…</p>}
      {inventory && <RouteList inventory={inventory} policy={policy} />}
      {(inventory || error) && (
        <button type="button" onClick={() => setAttempt(attempt + 1)}>
          <RefreshCw />
          Scan routes again
        </button>
      )}
      {inventory?.app && (
        <UrlMigration
          key={revision + String(policy.livePreview)}
          policy={policy}
          token={token}
          revision={revision}
          busy={busy}
          onApply={onMigration}
        />
      )}
    </section>
  )
}

function RouteList({
  inventory,
  policy,
}: {
  inventory: RouteInventory
  policy: SetupPolicy & UrlOptions
}) {
  const { defaultLocale, locales } = policy
  const routes = useMemo(() => routePlan(inventory, policy), [inventory, policy])
  const proxy = useMemo(() => proxyPlan(inventory), [inventory])
  const [locale, setLocale] = useState(defaultLocale)
  const omitPrefix = policy.prefix === 'as-needed' && locale === defaultLocale
  const actions =
    policy.prefix === 'domain' || policy.slugs
      ? { ...labels, prefix: 'Localized URL' }
      : omitPrefix
        ? { ...labels, prefix: 'Default URL' }
        : labels
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set())
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const start = page * pageSize
  const term = query.trim().toLowerCase()
  function address(row: (typeof routes)[number]) {
    if (row.action !== 'prefix') return row.current
    return (
      row.targets?.[locale] ??
      (omitPrefix ? row.defaultTarget : row.target?.replace('[locale]', locale)) ??
      row.current
    )
  }
  const results = routes.filter(
    (route) =>
      (filter === 'all' || filter === route.action) &&
      (route.current + ' ' + route.file + ' ' + address(route)).toLowerCase().includes(term),
  )
  return (
    <>
      {inventory.warnings.map((warning) => (
        <p className="warning" key={warning}>
          {warning}
        </p>
      ))}
      {inventory.app && !routes.length && <p>No page or route files found in {inventory.app}.</p>}
      {routes.length > 0 && (
        <>
          <div className="fields">
            <label>
              Preview language
              <select
                value={locale}
                onChange={(event) => {
                  setLocale(event.target.value)
                  setPage(0)
                }}
              >
                {locales.map((code) => (
                  <option key={code} value={code}>
                    {languageName(code)} ({code})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Filter routes
              <select
                value={filter}
                onChange={(event) => {
                  setPage(0)
                  setFilter(event.target.value)
                }}
              >
                <option value="all">All routes ({routes.length})</option>
                {Object.entries(actions).map(([action, label]) => (
                  <option key={action} value={action}>
                    {label} ({routes.filter((row) => row.action === action).length})
                  </option>
                ))}
              </select>
            </label>
            <label>
              Search routes
              <input
                type="search"
                placeholder="URL or file path"
                value={query}
                onChange={(event) => {
                  setPage(0)
                  setQuery(event.target.value)
                }}
              />
            </label>
          </div>
          <ProxyPreview proxy={proxy} policy={policy} routes={routes} locale={locale} />
          <p aria-live="polite">
            {results.length
              ? 'Showing ' +
                (start + 1) +
                '–' +
                Math.min(start + pageSize, results.length) +
                ' of ' +
                results.length +
                ' · Expand a route to inspect its files.'
              : 'No routes match. Try another filter or search term.'}
          </p>
          <div className="route-list">
            {results.slice(start, start + pageSize).map((row) => {
              const { file, current, action, destination, reason } = row
              const target = address(row)
              return (
                <details
                  key={file}
                  onToggle={(event) => {
                    const open = event.currentTarget.open
                    setExpanded((previous) => {
                      const next = new Set(previous)
                      if (open) next.add(file)
                      else next.delete(file)
                      return next
                    })
                  }}
                >
                  <summary>
                    <span data-action={action}>{actions[action]}</span>
                    <code>{current}</code>
                    {target !== current && (
                      <>
                        <ArrowRight aria-hidden="true" />
                        <code>{target}</code>
                      </>
                    )}
                  </summary>
                  <p>{reason}</p>
                  {row.action === 'prefix' && expanded.has(file) && (
                    <PagePublishing page={row} locale={locale} />
                  )}
                  <p>
                    Source <code>{file}</code>
                  </p>
                  {action === 'prefix' && (
                    <p>
                      Proposed file <code>{destination}</code>
                    </p>
                  )}
                </details>
              )
            })}
          </div>
          {results.length > pageSize && (
            <nav aria-label="Route pages">
              <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>
                Previous routes
              </button>
              <button
                type="button"
                disabled={start + pageSize >= results.length}
                onClick={() => setPage(page + 1)}
              >
                Next routes
              </button>
            </nav>
          )}
          <p>
            Before migrating, review layouts, navigation links and redirects from old URLs. Keep API
            handlers and static assets outside the language matcher.
          </p>
          <button
            type="button"
            onClick={() =>
              downloadJson('i18n-routes.json', {
                version: 1,
                strategy: 'url',
                prefix: policy.prefix ?? 'always',
                basePath: policy.basePath,
                siteDomain: policy.siteDomain,
                proxy,
                domains: policy.domains,
                slugs: policy.slugs,
                locales,
                defaultLocale,
                warnings: inventory.warnings,
                routes,
              })
            }
          >
            <FileDown />
            Download route plan
          </button>
        </>
      )}
    </>
  )
}
