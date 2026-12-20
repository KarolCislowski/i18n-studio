import { SourceComparison } from '../../shared/SourceChange'
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Table2, X } from 'lucide-react'
import { translationTable, type CatalogRow, type TableSnapshot } from '../../shared/catalog'
import { locales } from '../../shared/languages'
import { statuses, isStatus, type Status } from '../../shared/metadata'
import { useModalDialog } from '../../shared/useModalDialog'
import { Grid } from './Grid'
import { namespaces, filterRows } from './rows'
import './table.css'

const TransferDialog = lazy(() => import('./transfer/TransferDialog'))
type Props = {
  changed: () => void
  edit: (row: CatalogRow, locale: string) => void
  sources: ((key: string, close: () => void, changed: () => void) => ReactNode) | undefined
}
export default function TranslationTable(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="view" onClick={() => setOpen(true)}>
        <Table2 />
        Translation table
      </button>
      {open && createPortal(<TableDialog {...props} close={() => setOpen(false)} />, document.body)}
    </>
  )
}

const size = 20
function TableDialog({ edit, sources, close, changed }: Props & { close: () => void }) {
  const dialog = useModalDialog('input[type="search"]')
  const [data, setData] = useState<TableSnapshot>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [attempt, retry] = useState(0)
  const [query, search] = useState('')
  const [namespace, scope] = useState('')
  const [locale, language] = useState(locales[0] ?? '')
  const [status, filter] = useState('')
  const [page, go] = useState(0)
  const [keys, select] = useState<string[]>([])
  const [target, setTarget] = useState<Status>('Needs review')
  const [review, confirm] = useState<'baseline' | 'status' | null>(null)
  const [saving, setSaving] = useState(false)
  const [transfer, openTransfer] = useState(false)
  const [source, show] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    translationTable(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [attempt])
  const groups = useMemo(() => namespaces(data?.rows ?? []), [data])
  const rows = useMemo(
    () => filterRows(data?.rows ?? [], namespace, query, locale, status),
    [data, namespace, query, locale, status],
  )
  function reset() {
    go(0)
    select([])
    setNotice('')
    confirm(null)
  }
  function reload() {
    reset()
    setData(undefined)
    setError('')
    retry(attempt + 1)
  }
  async function apply() {
    if (!data) return
    setSaving(true)
    setError('')
    try {
      setData(
        await translationTable(undefined, {
          token: data.token,
          input:
            review === 'baseline'
              ? { revision: data.revision, action: 'baseline' }
              : { revision: data.revision, locale, keys, status: target },
        }),
      )
      reset()
      setNotice(
        review === 'baseline'
          ? 'Source baseline saved.'
          : 'Updated ' + keys.length + ' translations in ' + locale + '.',
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save reviews.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="translation-table repeat-dialog"
      aria-label="Translation table"
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        if (!saving) {
          if (review) confirm(null)
          else close()
        }
      }}
    >
      <div className="repeat-title">
        <Table2 />
        <h2>Translation table</h2>
        {data && !review && <button onClick={() => openTransfer(true)}>Import &amp; export</button>}
        <button aria-label="Close translation table" disabled={saving} onClick={close}>
          <X />
        </button>
      </div>
      {error && (
        <p role="alert">
          {error}{' '}
          <button disabled={saving} onClick={reload}>
            Reload table
          </button>
        </p>
      )}
      {notice && (data || error) && <p role="status">{notice}</p>}
      {!data && !error && <p role="status">Loading translations…</p>}
      {review === 'baseline' ? (
        <section>
          <h3>Track source changes from {locales[0]}?</h3>
          <p>
            Save the current source text for existing translations without a baseline across all
            namespaces and languages. Existing comparisons and review statuses stay unchanged.
          </p>
          <p>
            Studio saves these snapshots in i18n-studio.metadata.json. Approving a translation
            updates its snapshot.
          </p>
          <footer>
            <button disabled={saving} onClick={() => confirm(null)}>
              Back
            </button>
            <button disabled={saving} className="primary" onClick={apply}>
              Save baseline
            </button>
          </footer>
        </section>
      ) : review ? (
        <section>
          <h3>
            Set {keys.length} translations in {locale} to {target}?
          </h3>
          <p>Only review statuses will change. Catalog text stays unchanged.</p>
          <div className="translation-scroll">
            {rows
              .filter((row) => keys.includes(row.key))
              .map((row) => (
                <div className="review-row" key={row.key}>
                  <code>{row.key}</code> · {row.values[locale]}
                  {row.changes?.[locale] && <SourceComparison change={row.changes[locale]} />}
                </div>
              ))}
          </div>
          <footer>
            <button disabled={saving} onClick={() => confirm(null)}>
              Back
            </button>
            <button className="primary" disabled={saving} onClick={apply}>
              {saving ? 'Saving…' : 'Apply changes'}
            </button>
          </footer>
        </section>
      ) : (
        <>
          <div className="table-controls">
            <label>
              Search
              <input
                type="search"
                placeholder="Key or translation"
                value={query}
                onChange={(e) => {
                  reset()
                  search(e.target.value)
                }}
              />
            </label>
            <label>
              Namespace
              <select
                value={namespace}
                onChange={(e) => {
                  reset()
                  scope(e.target.value)
                }}
              >
                <option value="">All namespaces</option>
                {groups.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
            <label>
              Review language
              <select
                value={locale}
                onChange={(e) => {
                  reset()
                  language(e.target.value)
                }}
              >
                {locales.map((code) => (
                  <option key={code}>{code}</option>
                ))}
              </select>
            </label>
            <label>
              Filter status
              <select
                value={status}
                onChange={(e) => {
                  reset()
                  filter(e.target.value)
                }}
              >
                <option value="">All statuses</option>
                {['Missing', 'Source changed', ...statuses].map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
            </label>
          </div>
          {data && (
            <>
              <div className="table-actions">
                {keys.length ? (
                  <>
                    <strong>
                      {keys.length} selected · {locale}
                    </strong>
                    <button onClick={() => select([])}>Clear selection</button>
                    <label>
                      Set status{' '}
                      <select
                        value={target}
                        onChange={(e) => {
                          if (isStatus(e.target.value)) setTarget(e.target.value)
                        }}
                      >
                        {statuses.map((name) => (
                          <option key={name}>{name}</option>
                        ))}
                      </select>
                    </label>
                    <button className="primary" onClick={() => confirm('status')}>
                      Review {keys.length} {keys.length === 1 ? 'change' : 'changes'}
                    </button>
                  </>
                ) : (
                  <span>
                    Use arrow keys to navigate and Enter to edit. Select rows to update reviews in{' '}
                    {locale}.
                  </span>
                )}
              </div>
              <Grid
                key={page}
                rows={rows.slice(page * size, (page + 1) * size)}
                locale={locale}
                selected={keys}
                select={select}
                sources={sources ? show : undefined}
                edit={(row, code) => {
                  close()
                  edit(row, code)
                }}
              />
              <footer>
                <span>{rows.length} keys</span>
                {locales.length > 1 && (
                  <button onClick={() => confirm('baseline')}>Track source changes</button>
                )}
                <button disabled={page === 0} onClick={() => go(page - 1)}>
                  Previous
                </button>
                {page + 1} / {Math.max(1, Math.ceil(rows.length / size))}
                <button disabled={(page + 1) * size >= rows.length} onClick={() => go(page + 1)}>
                  Next
                </button>
              </footer>
            </>
          )}
        </>
      )}
      {transfer &&
        data &&
        createPortal(
          <Suspense fallback={<p role="status">Loading file tools…</p>}>
            <TransferDialog
              rows={data.rows}
              locale={locale}
              namespace={namespace}
              close={() => openTransfer(false)}
              saved={(count) => {
                openTransfer(false)
                reload()
                changed()
                setNotice('Imported ' + count + ' · ' + locale)
              }}
            />
          </Suspense>,
          document.body,
        )}
      {source &&
        sources &&
        createPortal(
          sources(source, () => show(''), close),
          document.body,
        )}
    </dialog>
  )
}
