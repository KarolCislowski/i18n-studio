import { useEffect, useState } from 'react'
import { agentRequest } from '../../shared/catalog'
import FileDiff from '../../shared/FileDiff'
import type { Request } from '../../../server/skills/manager'
import './agents.css'

type Status = Awaited<ReturnType<typeof agentRequest<'status'>>>
type Plan = Awaited<ReturnType<typeof agentRequest<'preview'>>>
const labels = { codex: 'Codex', claude: 'Claude Code', copilot: 'GitHub Copilot' }
const titles = {
  init: 'Install skills',
  update: 'Update skills',
  remove: 'Remove skills',
  undo: 'Undo last change',
  recover: 'Recover interrupted changes',
}
const message = (error: unknown) =>
  error instanceof Error ? error.message : 'Cannot check agent files. Refresh and retry.'

export default function AgentSettings({
  busy,
  wait,
}: {
  busy: boolean
  wait: (value: boolean) => void
}) {
  const [state, setState] = useState<Status>()
  const [error, fail] = useState('')
  const [notice, notify] = useState('')
  const [selected, select] = useState<string[]>([])
  const [plan, review] = useState<Plan>()
  useEffect(() => {
    let active = true
    agentRequest('status')
      .then((status) => {
        if (active) setState(status)
      })
      .catch((error) => {
        if (active) fail(message(error))
      })
    return () => {
      active = false
    }
  }, [])
  async function run(task: 'refresh' | 'apply' | Request) {
    wait(true)
    fail('')
    notify('')
    try {
      if (typeof task === 'object') {
        const result = await agentRequest('preview', task)
        if (!result.files.length && result.action !== 'recover') notify('No skill changes needed.')
        else review(result)
        return
      }
      if (task === 'apply' && plan) {
        await agentRequest('apply', { id: plan.id, confirm: true })
        notify('Skill changes applied.')
      }
      select([])
      review(undefined)
      setState(await agentRequest('status'))
    } catch (error) {
      review(undefined)
      fail(message(error))
      try {
        setState(await agentRequest('status'))
      } catch {
        setState(undefined)
      }
    } finally {
      wait(false)
    }
  }
  const available = (Object.keys(labels) as Array<keyof typeof labels>).filter(
    (key) => !state?.targets.includes(key),
  )
  return (
    <section className="agent-settings" aria-label="Project skills" aria-busy={busy}>
      <div className="agent-row">
        <strong>Project skills</strong>
        <button type="button" disabled={busy} onClick={() => run('refresh')}>
          Refresh agents
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {!state && !error && <p>Checking agent files…</p>}
      {state && (
        <>
          <dl>
            <div>
              <dt>Installed</dt>
              <dd>{state.installed ?? 'Not installed'}</dd>
            </div>
            <div>
              <dt>Bundled</dt>
              <dd>{state.available}</dd>
            </div>
          </dl>
          {state.issues
            .filter((issue) => issue !== error)
            .map((issue) => (
              <p key={issue}>{issue}</p>
            ))}
          {state.issues.length > 0 && !state.outdated && !state.recover && (
            <p>
              Save your edits separately, restore the managed files and refresh before retrying.
            </p>
          )}
          {plan ? (
            <div className="agent-review">
              <h3>{titles[plan.action]}</h3>
              <p>Review each file before applying. Local edits block replacement.</p>
              {!plan.files.length && (
                <p>Files are already restored. Applying clears the interrupted operation.</p>
              )}
              {plan.files.map(({ path, from, to }) => {
                const action =
                  to === undefined ? 'Remove' : from === undefined ? 'Create' : 'Update'
                return (
                  <details key={path}>
                    <summary>
                      {action} <code>{path}</code>
                    </summary>
                    <FileDiff file={{ action, before: from ?? '', content: to ?? '' }} />
                  </details>
                )
              })}
              <footer>
                <button type="button" disabled={busy} onClick={() => review(undefined)}>
                  Cancel
                </button>
                <button type="button" disabled={busy} onClick={() => run('apply')}>
                  Apply skill changes
                </button>
              </footer>
            </div>
          ) : state.recover ? (
            <button type="button" disabled={busy} onClick={() => run({ action: 'recover' })}>
              Preview recovery
            </button>
          ) : (
            <>
              {state.outdated && (
                <button type="button" disabled={busy} onClick={() => run({ action: 'update' })}>
                  Preview update
                </button>
              )}
              {state.targets.map((target) => (
                <div className="agent-row" key={target}>
                  <strong>{labels[target]}</strong>
                  <button
                    type="button"
                    disabled={busy || (state.outdated && state.targets.length > 1)}
                    onClick={() => run({ action: 'remove', targets: [target] })}
                  >
                    Remove {labels[target]}
                  </button>
                </div>
              ))}
              {available.length > 0 && !state.outdated && (
                <>
                  <p>
                    Install eight skills for audits, setup, migration, translation, key refactoring,
                    languages, media and change review. Installation only adds instructions.
                  </p>
                  <div className="package-options">
                    {available.map((target) => (
                      <label key={target}>
                        <input
                          type="checkbox"
                          disabled={busy}
                          checked={selected.includes(target)}
                          onChange={(event) =>
                            select(
                              event.target.checked
                                ? [...selected, target]
                                : selected.filter((t) => t !== target),
                            )
                          }
                        />
                        {labels[target]}
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={busy || !selected.length}
                    onClick={() => run({ action: 'init', targets: selected })}
                  >
                    Preview installation
                  </button>
                </>
              )}
              <p>
                Copilot also discovers Codex and Claude Code skills. Removing one agent can leave
                shared files in place.
              </p>
              <div className="agent-row">
                {state.undo && (
                  <button type="button" disabled={busy} onClick={() => run({ action: 'undo' })}>
                    Preview undo
                  </button>
                )}
                {state.targets.length > 1 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => run({ action: 'remove', targets: state.targets })}
                  >
                    Remove all skills
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}
