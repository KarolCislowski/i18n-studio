import { useMemo, useState } from 'react'
import { discoverPages, resolvePage } from './viewRoutes'
import { setupBodyLimit } from './setupRequest'
import { appOrigin } from './launch'
import { studioView, type ViewPolicy } from './livePreview'
import type { RouteScan } from './useRouteInventory'

type Draft = { included?: boolean; values?: string[] }

export function useViewSelection(
  inventory: RouteScan['inventory'],
  policy: ViewPolicy,
  hasManual = false,
) {
  const pages = useMemo(() => (inventory ? discoverPages(inventory) : []), [inventory])
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const paths: string[] = []
  const urls = new Set<string>()
  const rows = pages.map((page) => {
    const draft = drafts[page.pattern]
    const values = draft?.values ?? []
    const path = resolvePage(page, values)
    const included = draft?.included ?? !!path
    const view = path ? studioView(path, policy) : undefined
    const duplicate = !!view && included && urls.has(view.path)
    if (included && path && view) {
      paths.push(path)
      urls.add(view.path)
    }
    function update(changes: Draft) {
      setDrafts((previous) => ({
        ...previous,
        [page.pattern]: { ...previous[page.pattern], ...changes },
      }))
    }
    return { page, values, included, view, duplicate, update }
  })
  function selectReady(include: boolean) {
    setDrafts(
      Object.fromEntries(
        rows.map(({ page, values, view }) => [
          page.pattern,
          { values, included: include && !!view },
        ]),
      ),
    )
  }
  function validate() {
    if (inventory?.reactPatterns && !rows.some((row) => row.included))
      return hasManual ? '' : 'Select a page or add a manual view.'
    if (!pages.length)
      return 'No supported pages found. Add an App Router page or turn off live preview.'
    if (rows.some((row) => row.included && !row.view))
      return 'Complete the selected examples or uncheck those pages.'
    if (paths.length !== urls.size)
      return 'Two views share an address. Change an example or uncheck one page.'
    if (!paths.length) return 'Select at least one page or enter an example to enable live preview.'
    if (JSON.stringify({ ...policy, livePreview: true, viewPaths: paths }).length > setupBodyLimit)
      return 'The setup request is too large. Select fewer views or shorten your examples.'
    return ''
  }
  return { rows, paths, error: validate(), selectReady, origin: appOrigin(policy.launch) }
}

export function ViewSelection({
  scan,
  selection,
  busy,
}: {
  scan: RouteScan
  selection: ReturnType<typeof useViewSelection>
  busy: boolean
}) {
  const { inventory, error, rescan } = scan
  const { rows, paths } = selection
  return (
    <section aria-label="Studio views" className="view-selection">
      <h3>
        Studio views
        {inventory && (
          <span>
            {paths.length} of {rows.length} selected
          </span>
        )}
      </h3>
      {!inventory && !error && <p role="status">Finding pages…</p>}
      {error && <p role="alert">{error}</p>}
      {inventory?.warnings.map((warning) => (
        <p key={warning} className="warning">
          {warning}
        </p>
      ))}
      {inventory && (
        <>
          <p>
            Enter sample values to include dynamic pages. Use public examples only. Values are saved
            in project files.
          </p>
          {rows.length > 0 && (
            <div className="view-actions">
              <button type="button" disabled={busy} onClick={() => selection.selectReady(true)}>
                Select ready pages
              </button>
              <button type="button" disabled={busy} onClick={() => selection.selectReady(false)}>
                Clear selection
              </button>
            </div>
          )}
          <div className="view-list">
            {rows.map(({ page, values, included, view, duplicate, update }) => (
              <div key={page.pattern} className="view-row">
                <label>
                  <input
                    type="checkbox"
                    aria-label={'Include ' + page.pattern}
                    checked={included}
                    disabled={busy}
                    onChange={(event) => update({ included: event.target.checked })}
                  />
                  <code>{page.pattern}</code>
                </label>
                {page.parameters.length > 0 && (
                  <div className="view-fields">
                    {page.parameters.map((param, index) => (
                      <label key={index}>
                        {param.name}
                        {param.optional ? ' (optional)' : ''}
                        <input
                          aria-label={'Example ' + param.name + ' for ' + page.pattern}
                          placeholder={param.multiple ? 'guide/start' : 'Example value'}
                          value={values[index] ?? ''}
                          disabled={busy}
                          onChange={(event) => {
                            const next = [...values]
                            next[index] = event.target.value
                            update({ values: next, included: true })
                          }}
                        />
                      </label>
                    ))}
                  </div>
                )}
                {included && view && (
                  <div className="view-address">
                    <strong>{view.name}</strong>{' '}
                    <code>
                      {selection.origin}
                      {view.path}
                    </code>
                  </div>
                )}
                {included && !view && (
                  <p>
                    Enter each required value. Only catch-all parameters accept multiple segments
                    separated by a slash.
                  </p>
                )}
                {duplicate && <p>Address already selected.</p>}
              </div>
            ))}
          </div>
          {selection.error && <p role="alert">{selection.error}</p>}
        </>
      )}
      {(inventory || error) && (
        <button type="button" disabled={busy} onClick={rescan}>
          Find pages again
        </button>
      )}
    </section>
  )
}
