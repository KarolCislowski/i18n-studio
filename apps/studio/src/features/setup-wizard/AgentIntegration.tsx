import { useEffect, useState } from 'react'
import FileDiff from '../../shared/FileDiff'
import { request } from './setupRequest'
import type { setupAgents } from '../../../server/setup/agents'

type Preview = ReturnType<ReturnType<typeof setupAgents>['inspect']>
const options = { codex: 'Codex', claude: 'Claude Code', copilot: 'GitHub Copilot' }

export function useAgents(token: string, revision: string, enabled: boolean) {
  const [selection, select] = useState<string[]>([])
  const [response, setResponse] = useState<{
    selection: string[]
    revision: string
    plan?: Preview
  }>()
  useEffect(() => {
    if (!enabled) return
    let active = true
    request({ token, revision }, 'agents', selection)
      .then((plan) => {
        if (active) setResponse({ selection, revision, plan })
      })
      .catch(() => {
        if (active) setResponse({ selection, revision })
      })
    return () => {
      active = false
    }
  }, [token, revision, selection, enabled])
  const current =
    response?.revision === revision && response.selection === selection ? response : undefined
  const id = current?.plan?.id
  return {
    selection,
    select,
    id,
    blocked: selection.length > 0 && !id,
    plan: current?.plan,
    failed: !!current && !current.plan,
  }
}

export default function AgentIntegration({
  agents,
  busy,
}: {
  agents: ReturnType<typeof useAgents>
  busy: boolean
}) {
  const { selection, select, plan, failed } = agents
  return (
    <section className="file-preview live-option agent-integration">
      <h2>AI Agent Integration</h2>
      <p>
        Optional. Add eight skills for audits, setup, migration, translation, key refactoring,
        languages, media and change review. Suggestions use project folders. Leave all boxes
        unchecked to skip.
      </p>
      <fieldset disabled={busy}>
        <legend>Project agents</legend>
        {Object.entries(options).map(([key, label]) => (
          <label key={key}>
            <input
              type="checkbox"
              checked={selection.includes(key)}
              onChange={(event) =>
                select(
                  event.target.checked
                    ? [...selection, key]
                    : selection.filter((target) => target !== key),
                )
              }
            />
            {label}
            {plan?.suggested.includes(key) && <small>Suggested</small>}
          </label>
        ))}
      </fieldset>
      {selection.length > 0 && (
        <>
          <p>
            Copilot can also discover Codex and Claude Code skills. Selecting both creates two
            copies that Copilot may see.
          </p>
          <button type="button" disabled={busy} onClick={() => select([])}>
            Skip agent integration
          </button>
          {failed ? (
            <p role="alert">
              Cannot prepare agent files. Check existing skills with dev-i18n-studio skills doctor,
              then retry or skip agent integration.
            </p>
          ) : !plan ? (
            <p role="status">Checking agent files…</p>
          ) : !plan.files.length ? (
            <p>Selected skills already installed.</p>
          ) : (
            plan.files.map(({ path, from, to }) => {
              const action = to === undefined ? 'Remove' : from === undefined ? 'Create' : 'Update'
              return (
                <details key={path}>
                  <summary>
                    <span>{action}</span>
                    <code>{path}</code>
                  </summary>
                  <FileDiff file={{ action, before: from ?? '', content: to ?? '' }} />
                </details>
              )
            })
          )}
          {failed && (
            <button type="button" disabled={busy} onClick={() => select([...selection])}>
              Retry agent review
            </button>
          )}
        </>
      )}
    </section>
  )
}
