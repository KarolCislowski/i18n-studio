import { ToolDialog } from '../workspace-windows'
import { useState } from 'react'
import { locales, languageName } from '../../shared/languages'
import { downloadJson } from '../../shared/downloadJson'
import { listCatalog, reviewAgentBatch } from '../../shared/catalog'
import { template } from './model'
import Proposals from './Proposals'
import './review.css'

export default function AgentReview({
  close,
  changed,
}: {
  close: () => void
  changed: () => void
}) {
  const [locale, choose] = useState(locales[1] ?? '')
  const [prefix, filter] = useState('')
  const [busy, wait] = useState(false)
  const [error, fail] = useState('')
  const [batch, setBatch] = useState<Awaited<ReturnType<typeof reviewAgentBatch>>>()
  async function run(file?: File) {
    wait(true)
    fail('')
    try {
      if (!file) {
        const data = template(await listCatalog(), locales[0]!, locale, prefix.trim())
        downloadJson('agent-proposal.json', data)
        return
      }
      if (file.size > 1024 * 1024) throw Error('Split the file into batches of at most 1 MiB.')
      const value: unknown = JSON.parse(await file.text())
      setBatch(await reviewAgentBatch(value))
    } catch (error) {
      fail(
        error instanceof SyntaxError
          ? 'Invalid JSON. Check the proposal file.'
          : error instanceof Error
            ? error.message
            : 'Cannot read proposal.',
      )
    } finally {
      wait(false)
    }
  }
  return (
    <ToolDialog className="agent-review" title="Agent Review" close={close} busy={busy}>
      {' '}
      {batch ? (
        <Proposals
          batch={batch}
          changed={changed}
          busy={busy}
          wait={wait}
          reset={() => setBatch(undefined)}
        />
      ) : (
        <div className="ar-body">
          {!locale ? (
            <p>Add another language to review translation proposals.</p>
          ) : (
            <>
              <h3>Prepare a translation batch</h3>
              <p>
                Download source and current text for one language. Ask your agent to fill in{' '}
                <code>agent</code> and the proposed <code>after</code> values without editing the
                catalogs.
              </p>
              <div className="ar-fields">
                <label>
                  Target language
                  <select value={locale} onChange={(e) => choose(e.target.value)}>
                    {locales.slice(1).map((code) => (
                      <option key={code} value={code}>
                        {languageName(code)} · {code}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Key prefix
                  <input
                    value={prefix}
                    placeholder="All keys"
                    onChange={(e) => filter(e.target.value)}
                  />
                </label>
              </div>
              <button disabled={busy} onClick={() => run()}>
                Download template
              </button>
              <hr />
              <h3>Review a proposal</h3>
              <p>
                Open a completed JSON file with up to 500 items and 1 MiB. Nothing is written until
                you confirm your selection.
              </p>
              <label>
                Proposal file
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void run(file)
                  }}
                />
              </label>
              {error && <p role="alert">{error}</p>}
            </>
          )}
        </div>
      )}
    </ToolDialog>
  )
}
