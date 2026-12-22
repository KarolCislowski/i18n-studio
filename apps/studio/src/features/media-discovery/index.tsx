import { suggestKeys } from './keys'
import { useState, useEffect, useMemo } from 'react'
import { createPortal } from 'react-dom'
import { ScanSearch, X } from 'lucide-react'
import { mediaRequest } from '../../shared/catalog'
import { useModalDialog } from '../../shared/useModalDialog'
import { FileReview, type Load } from '../file-review'
import './discovery.css'

import { SourceList, type Report, type Review, type Item, type Choice } from './SourceList'
type Props = { run?: (input: object) => Promise<unknown>; load?: Load }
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
function DiscoveryDialog({ run = live, load, close }: Props & { close: () => void }) {
  const ref = useModalDialog()
  const [report, setReport] = useState<Report>()
  const [review, setReview] = useState<Review>()
  const [choices, setChoices] = useState(new Map<string, Choice>())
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
  function defaults(item: Item): Choice {
    return {
      source: item.source,
      key: suggestions.get(item.source) ?? '',
      uses: item.uses.map((_, index) => index),
    }
  }
  const items =
    report?.items.filter((item) =>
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
  const invalid =
    selected.length > 100 ||
    selected.some(
      (choice) =>
        !choice.key ||
        report?.keys.includes(choice.key) ||
        selected.some((other) => other !== choice && other.key === choice.key),
    )
  return (
    <dialog
      ref={ref}
      className="workspace-picker discovery"
      aria-label="Discover media"
      onCancel={(event) => {
        event.preventDefault()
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
              Register assets and remember selected locations for migration. Components stay
              unchanged.
            </p>
            {report.initialize && (
              <p>Applying will create the manifest and next-intl media helpers.</p>
            )}
            <fieldset disabled={busy}>
              {review ? (
                <section>
                  <h3>Review media changes</h3>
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
                                  {use.component} · {use.attribute} · {use.path}:{use.line}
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
                              { ...choice, locale: undefined },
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
                  {invalid && (
                    <p role="alert">
                      Select up to 100 sources and choose a unique new key for each.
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
                      disabled={busy || invalid || (!selected.length && !report.initialize)}
                      onClick={() =>
                        perform(async () =>
                          setReview(
                            (await run({
                              action: 'review',
                              id: report.id,
                              items: selected,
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
