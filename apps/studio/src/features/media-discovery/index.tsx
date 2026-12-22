import { BulkActions } from './BulkActions'
import { variantSuggestions, suggestKeys } from './keys'
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ScanSearch, X } from 'lucide-react'
import { mediaRequest } from '../../shared/catalog'
import { useModalDialog } from '../../shared/useModalDialog'
import { FileReview, type Load } from '../file-review'
import './discovery.css'

import { SourceList, type Report, type Review, type Item, type Choice } from './SourceList'
type Props = { onSaved?: () => void; run?: (input: object) => Promise<unknown>; load?: Load }
const live = (input: object) => mediaRequest('discovery', input)
export default function MediaDiscovery(props: Props) {
  const [open, show] = useState(false)
  return (
    <>
      <button className="discover-button" type="button" onClick={() => show(true)}>
        <ScanSearch />
        Discover media
      </button>
      {open &&
        createPortal(<DiscoveryDialog {...props} close={() => show(false)} />, document.body)}
    </>
  )
}
function DiscoveryDialog({ run = live, load, close, onSaved }: Props & { close: () => void }) {
  const ref = useModalDialog()
  const [report, setReport] = useState<Report>()
  const [review, setReview] = useState<Review>()
  const [choices, setChoices] = useState(new Map<string, Choice>())
  const [exclude, hide] = useState<string[]>([])
  const [restore, show] = useState<string[]>([])
  const [replace, setReplace] = useState(false)
  const [filter, search] = useState('')
  const [page, go] = useState(0)
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [saved, done] = useState(false)
  async function perform(task: () => Promise<void>) {
    wait(true)
    fail('')
    try {
      await task()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not inspect media.')
    } finally {
      wait(false)
    }
  }
  function scan() {
    return perform(async () => {
      setReport(undefined)
      hide([])
      show([])
      setReplace(false)
      setChoices(new Map())
      setReview(undefined)
      done(false)
      go(0)
      search('')
      setReport((await run({ action: 'scan' })) as Report)
    })
  }
  useEffect(() => {
    void scan()
  }, [])
  const suggestions = useMemo(
    () => suggestKeys(report?.items.map((item) => item.source) ?? [], report?.keys ?? []),
    [report],
  )
  const variants = useMemo(
    () =>
      variantSuggestions(
        report?.items.map((item) => item.source) ?? [],
        report?.locales ?? [],
        report?.keys ?? [],
      ),
    [report],
  )
  function defaults(item: Item): Choice {
    return {
      source: item.source,
      key: suggestions.get(item.source) ?? '',
      ...variants.get(item.source),
      uses: item.uses.map((_, index) => index),
    }
  }
  const items =
    report?.items.filter(
      (item) =>
        !exclude.includes(item.source) &&
        item.source.toLowerCase().includes(filter.trim().toLowerCase()),
    ) ?? []
  const visible = items.slice(page * 10, page * 10 + 10)
  const selected = Array.from(choices.values())
  function update(item: Item, choice?: Choice) {
    const next = new Map(choices)
    if (choice) next.set(item.source, choice)
    else next.delete(item.source)
    setChoices(next)
  }
  const available = new Map(report?.items.map((item) => [item.source, item]))
  const eligible = selected.reduce(
    (sum, choice) =>
      sum +
      choice.uses.filter((index) => !available.get(choice.source)?.uses[index]?.manualOnly).length,
    0,
  )
  const invalid =
    exclude.length + restore.length > 100 ||
    (replace && eligible > 100) ||
    selected.length > 100 ||
    selected.some(
      (choice) =>
        !choice.key ||
        report?.keys.includes(choice.key) ||
        selected.some(
          (other) =>
            other !== choice &&
            other.key === choice.key &&
            (!choice.locale ||
              !other.locale ||
              choice.locale === other.locale ||
              available.get(choice.source)?.type !== available.get(other.source)?.type),
        ),
    )
  return (
    <dialog
      ref={ref}
      className="workspace-picker discovery"
      aria-label="Discover media"
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (!busy) close()
      }}
    >
      <div className="discovery-heading">
        <ScanSearch />
        <h2>Discover media</h2>
        <button aria-label="Close discovery" type="button" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Working…</p>}
      {saved ? (
        <p role="status">Media changes saved.</p>
      ) : (
        report && (
          <>
            <p>
              {report.items.length} available · {report.registered} already registered ·{' '}
              {report.scanned} source files · {report.workspacePaths.length} shared packages
            </p>
            <p>
              Review sources and their uses. Register them for later migration or replace selected
              JSX references now. Manual edits stay unchanged.
            </p>
            {report.initialize && (
              <p>Applying will create the manifest and next-intl media helpers.</p>
            )}
            <fieldset disabled={busy}>
              {review ? (
                <section>
                  <h3>Review media changes</h3>
                  <p>
                    {review.replaced} component replacements · {exclude.length} exclusions ·{' '}
                    {restore.length} restored
                  </p>
                  {exclude.map((source) => (
                    <p key={source}>Exclude · {source}</p>
                  ))}
                  {restore.map((source) => (
                    <p key={source}>Restore · {source}</p>
                  ))}
                  {selected.map((choice) => (
                    <div key={choice.source}>
                      <p>
                        <strong>{choice.key}</strong> · {choice.locale ?? 'Shared'} ·{' '}
                        {choice.source}
                      </p>
                      {choice.uses.length > 0 && (
                        <details>
                          <summary>Selected locations ({choice.uses.length})</summary>
                          {choice.uses.map((index) => {
                            const use = report.items.find((item) => item.source === choice.source)
                              ?.uses[index]
                            return (
                              use && (
                                <p key={index}>
                                  {use.component} · {use.attribute} · {use.path}:{use.line} ·{' '}
                                  {review.replaced && !use.manualOnly ? 'Replace' : 'Keep'}
                                </p>
                              )
                            )
                          })}
                        </details>
                      )}
                    </div>
                  ))}
                  {review.paths.map((path) => (
                    <code key={path}>{path}</code>
                  ))}
                  <FileReview token={review.token} load={load} />
                  <div className="discovery-actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        fail('')
                        setReview(undefined)
                      }}
                    >
                      Back to selection
                    </button>
                    <button
                      type="button"
                      className="confirm-media"
                      disabled={busy}
                      onClick={() =>
                        perform(async () => {
                          await run({ action: 'apply', token: review.token })
                          done(true)
                          onSaved?.()
                        })
                      }
                    >
                      Apply media
                    </button>
                  </div>
                </section>
              ) : (
                <>
                  <p>
                    {report.dynamic} dynamic references · {report.skipped} skipped
                  </p>
                  {report.manual.length > 0 && (
                    <details>
                      <summary>Manual review ({report.manual.length})</summary>
                      {report.manual.map((use) => (
                        <p key={use.path + ':' + use.offset}>
                          {use.path}:{use.line} · {use.component} · {use.source}
                        </p>
                      ))}
                    </details>
                  )}
                  <BulkActions
                    report={report}
                    selected={selected}
                    defaults={defaults}
                    variants={variants}
                    excluded={exclude}
                    update={setChoices}
                    exclude={() => {
                      hide([...exclude, ...selected.map((choice) => choice.source)])
                      setChoices(new Map())
                      go(0)
                    }}
                  />
                  {(report.excluded.length > 0 || exclude.length > 0) && (
                    <details className="discovery-exclusions">
                      <summary>
                        Excluded sources ({report.excluded.length + exclude.length})
                      </summary>
                      {exclude.map((source) => (
                        <p key={source}>
                          {source}{' '}
                          <button
                            type="button"
                            onClick={() => hide(exclude.filter((s) => s !== source))}
                          >
                            Cancel exclusion
                          </button>
                        </p>
                      ))}
                      {report.excluded.map((source) => (
                        <p key={source}>
                          {source}{' '}
                          <button
                            type="button"
                            onClick={() =>
                              show(
                                restore.includes(source)
                                  ? restore.filter((s) => s !== source)
                                  : [...restore, source],
                              )
                            }
                          >
                            {restore.includes(source) ? 'Cancel restore' : 'Restore'}
                          </button>
                        </p>
                      ))}
                    </details>
                  )}
                  <input
                    type="search"
                    aria-label="Filter discovered media"
                    placeholder="Filter by source"
                    value={filter}
                    onChange={(event) => {
                      search(event.target.value)
                      go(0)
                    }}
                  />
                  <div className="discovery-actions">
                    <button
                      type="button"
                      disabled={!visible.length}
                      onClick={() => {
                        const next = new Map(choices)
                        for (const item of visible)
                          if (!next.has(item.source)) next.set(item.source, defaults(item))
                        setChoices(next)
                      }}
                    >
                      Select visible
                    </button>
                    <button
                      type="button"
                      disabled={!selected.length}
                      onClick={() =>
                        setChoices(
                          new Map(
                            selected.map((choice) => [
                              choice.source,
                              {
                                ...choice,
                                locale: undefined,
                                key: selected.some(
                                  (other) => other !== choice && other.key === choice.key,
                                )
                                  ? (suggestions.get(choice.source) ?? choice.key)
                                  : choice.key,
                              },
                            ]),
                          ),
                        )
                      }
                    >
                      Make selected shared
                    </button>
                    <button
                      type="button"
                      disabled={!selected.length}
                      onClick={() => setChoices(new Map())}
                    >
                      Clear selection
                    </button>
                  </div>
                  {!visible.length && <p>No unregistered media matches this view.</p>}
                  <SourceList
                    visible={visible}
                    run={run}
                    scanId={report.id}
                    variants={variants}
                    choices={choices}
                    update={update}
                    defaults={defaults}
                    locales={report.locales}
                  />
                  {items.length > 10 && (
                    <div className="discovery-actions">
                      <button type="button" disabled={!page} onClick={() => go(page - 1)}>
                        Previous
                      </button>
                      {page + 1} / {Math.ceil(items.length / 10)}
                      <button
                        type="button"
                        disabled={(page + 1) * 10 >= items.length}
                        onClick={() => go(page + 1)}
                      >
                        Next
                      </button>
                    </div>
                  )}
                  {eligible > 0 && (
                    <label className="replace-media">
                      <input
                        type="checkbox"
                        checked={replace}
                        onChange={(event) => setReplace(event.target.checked)}
                      />
                      Replace selected JSX references ({eligible})
                    </label>
                  )}
                  {invalid && (
                    <p role="alert">
                      Choose new keys. Variants need the same type and distinct languages. Limit
                      each batch to 100 sources, 100 exclusions or restores and 100 replacements.
                    </p>
                  )}
                  <div className="discovery-actions">
                    <button type="button" disabled={busy} onClick={scan}>
                      Scan again
                    </button>
                    <span>{selected.length} selected</span>
                    <button
                      type="button"
                      className="confirm-media"
                      disabled={
                        busy ||
                        invalid ||
                        (!selected.length &&
                          !report.initialize &&
                          !exclude.length &&
                          !restore.length)
                      }
                      onClick={() =>
                        perform(async () =>
                          setReview(
                            (await run({
                              action: 'review',
                              id: report.id,
                              items: selected,
                              exclude,
                              restore,
                              replace: replace && eligible > 0,
                            })) as Review,
                          ),
                        )
                      }
                    >
                      Review media
                    </button>
                  </div>
                </>
              )}
            </fieldset>
          </>
        )
      )}
      {!report && !busy && (
        <button type="button" onClick={scan}>
          Try again
        </button>
      )}
    </dialog>
  )
}
