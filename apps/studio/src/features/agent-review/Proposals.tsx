import { useState } from 'react'
import type { AgentPreview } from '../../../server/agentReview'
import { applyAgentBatch } from '../../shared/catalog'
import { downloadJson } from '../../shared/downloadJson'
import { feedback } from './model'

type Props = {
  batch: AgentPreview
  changed: () => void
  busy: boolean
  wait: (value: boolean) => void
  reset: () => void
}
export default function Proposals({ batch, changed, busy, wait, reset }: Props) {
  const [selected, select] = useState(new Set<string>())
  const [notes, edit] = useState(new Map<string, string>())
  const [applied, done] = useState(false)
  const [error, fail] = useState('')
  const groups = new Map<string, AgentPreview['items']>()
  for (const item of batch.items) {
    const group = item.key.includes('.') ? item.key.split('.')[0]! : 'Top-level keys'
    const list = groups.get(group) ?? []
    list.push(item)
    groups.set(group, list)
  }
  function toggle(keys: string[], add: boolean) {
    const next = new Set(selected)
    for (const key of keys)
      if (add) next.add(key)
      else next.delete(key)
    select(next)
  }
  async function apply() {
    wait(true)
    fail('')
    try {
      await applyAgentBatch(batch.token, [...selected])
      done(true)
      changed()
    } catch (error) {
      fail(error instanceof Error ? error.message : 'Cannot apply changes. Review the file again.')
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <div className="ar-body">
        <strong>
          {batch.agent} · {batch.id}
        </strong>
        <p>
          Reported by the file · {batch.sourceLocale} → {batch.locale} · {batch.items.length}{' '}
          proposals
        </p>
        <p>
          Checks compare the listed catalog keys only. Blocked items stay unchanged. Applying edits
          does not approve their translation status.
        </p>
        {batch.terms.length > 0 && (
          <details>
            <summary>Glossary · {batch.locale}</summary>
            {batch.terms.map((term, index) => (
              <p key={index}>
                {term.avoid} → {term.preferred}
              </p>
            ))}
          </details>
        )}
        {[...groups].map(([group, items]) => {
          const keys = items.filter((i) => i.eligible).map((i) => i.key)
          const all = keys.length > 0 && keys.every((key) => selected.has(key))
          return (
            <section key={group}>
              <div className="ar-line">
                <h3>{group}</h3>
                <button
                  disabled={applied || busy || !keys.length}
                  onClick={() => toggle(keys, !all)}
                >
                  {all ? 'Clear' : 'Select'} {group}
                </button>
              </div>
              {items.map((item) => (
                <article key={item.key}>
                  <label className="ar-key">
                    <input
                      type="checkbox"
                      aria-label={'Select ' + item.key}
                      disabled={applied || busy || !item.eligible}
                      checked={selected.has(item.key)}
                      onChange={(e) => toggle([item.key], e.target.checked)}
                    />
                    <code>{item.key}</code>
                  </label>
                  {item.context && (
                    <p>
                      {[
                        item.context.description,
                        item.context.usage,
                        item.context.tone,
                        item.context.limit && 'Limit ' + item.context.limit + ' characters',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                  <div className="ar-values">
                    <div>
                      <small>Source · {batch.sourceLocale}</small>
                      {item.source ?? 'Missing'}
                    </div>
                    <div>
                      <small>
                        {applied && selected.has(item.key) ? 'Previous' : 'Current'} ·{' '}
                        {batch.locale}
                      </small>
                      {item.before === null
                        ? 'Missing'
                        : item.before.trim()
                          ? item.before
                          : 'Blank'}
                    </div>
                    <div>
                      <small>
                        {applied && selected.has(item.key) ? 'Applied' : 'Proposed'} ·{' '}
                        {batch.locale}
                      </small>
                      {item.after.trim() ? item.after : 'Blank'}
                    </div>
                  </div>
                  {item.incomplete && (
                    <p className="ar-warn">
                      Incomplete comparison. The source or current text differs from the recording
                      or is unavailable. Request a fresh proposal.
                    </p>
                  )}
                  {item.introduced.length > 0 && (
                    <p className="ar-bad">
                      <strong>New issues</strong> · {item.introduced.join(', ')}
                    </p>
                  )}
                  {item.existing.length > 0 && (
                    <p className="ar-warn">
                      <strong>Existing issues</strong> · {item.existing.join(', ')}
                    </p>
                  )}
                  {item.resolved.length > 0 && (
                    <p className="ar-good">
                      <strong>Resolved by proposal</strong> · {item.resolved.join(', ')}
                    </p>
                  )}
                  <input
                    type="text"
                    maxLength={500}
                    placeholder="Feedback for the agent"
                    aria-label={'Feedback for ' + item.key}
                    value={notes.get(item.key) ?? ''}
                    onChange={(e) => edit(new Map(notes).set(item.key, e.target.value))}
                  />
                </article>
              ))}
            </section>
          )
        })}
      </div>
      <footer>
        {error && <p role="alert">{error} Reload the proposal before retrying.</p>}
        {applied && (
          <p role="status">
            Applied {selected.size} {selected.size === 1 ? 'translation' : 'translations'}.
          </p>
        )}
        <small>
          Feedback includes identifiers, decisions, issue counts and your notes. Keep private
          details out of notes.
        </small>
        <div className="ar-line">
          <button disabled={busy} onClick={reset}>
            New review
          </button>
          <button
            disabled={busy}
            onClick={() =>
              downloadJson('agent-feedback.json', feedback(batch, selected, notes, applied))
            }
          >
            Export feedback
          </button>
          {!applied && (
            <button
              className="ar-primary"
              disabled={busy || !selected.size || !!error}
              onClick={apply}
            >
              Apply selected ({selected.size})
            </button>
          )}
        </div>
      </footer>
    </>
  )
}
