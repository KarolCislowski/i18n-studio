import { useState } from 'react'
import { compareKeys } from '../../shared/catalog'
import { languageName, locales } from '../../shared/languages'
import type { Comparison, MergeDecision, Side } from '../../../server/keyUsage/merge'
import type { MessageContext } from '../../shared/metadata'
import type { UsageReport } from '../../../server/keyUsage/report'

type Props = {
  name: string
  report: UsageReport
  cancel: () => void
  review: (target: string, decision: MergeDecision) => void
  setSaving: (busy: boolean) => void
}
export function contextText(value: MessageContext) {
  return (
    [
      value.description,
      value.usage && 'Usage · ' + value.usage,
      value.tone && 'Tone · ' + value.tone,
      value.limit === null ? '' : value.limit + ' characters',
    ]
      .filter(Boolean)
      .join('\n') || 'No guidance'
  )
}

export function Merge({ name, report, cancel, review, setSaving }: Props) {
  const [target, setTarget] = useState('')
  const [data, setData] = useState<Comparison>()
  const [error, setError] = useState('')
  const [choices, choose] = useState<Record<string, Side>>({})
  const [context, setContext] = useState<Side>()
  const options = report.keys.filter(
    (row) => row.key !== name && row.missing.length < locales.length,
  )
  const destination = options.find((row) => row.key === target)
  function reset() {
    setData(undefined)
    choose({})
    setContext(undefined)
    setError('')
  }
  async function compare() {
    reset()
    setSaving(true)
    try {
      setData(await compareKeys(name, target))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <>
      <p>
        Merge into an existing key. All direct uses of <strong>{name}</strong> will switch to the
        destination and the original key will be removed.
      </p>
      <label>
        Destination key
        <input
          list="merge-destinations"
          value={target}
          onChange={(event) => {
            reset()
            setTarget(event.target.value)
          }}
        />
      </label>
      <datalist id="merge-destinations">
        {options.map((row) => (
          <option key={row.key} value={row.key} />
        ))}
      </datalist>
      <div className="repeat-actions">
        <button onClick={cancel}>Cancel merge</button>
        <button disabled={!destination} onClick={compare}>
          Compare keys
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <h4>Choose which translations to keep</h4>
          <p>
            These choices will also affect the {destination?.uses.length} existing references to{' '}
            <strong>{target}</strong>. Review status follows the selected translation.
          </p>
          {locales.map((code) => {
            const a = data.source[code]
            const b = data.destination[code]
            const conflict = data.conflicts.includes(code)
            return (
              <fieldset className="merge-pair" key={code}>
                <legend>
                  {languageName(code)} ({code})
                </legend>
                {conflict ? (
                  <>
                    <label>
                      <input
                        type="radio"
                        name={'translation-' + code}
                        checked={choices[code] === 'source'}
                        onChange={() => choose({ ...choices, [code]: 'source' })}
                      />
                      <span>
                        <strong>{name}</strong>
                        {a}
                      </span>
                    </label>
                    <label>
                      <input
                        type="radio"
                        name={'translation-' + code}
                        checked={choices[code] === 'target'}
                        onChange={() => choose({ ...choices, [code]: 'target' })}
                      />
                      <span>
                        <strong>{target}</strong>
                        {b}
                      </span>
                    </label>
                  </>
                ) : (
                  <p>
                    {a === undefined && b === undefined ? (
                      'Missing in both keys'
                    ) : (
                      <>
                        <strong>{a === b ? 'Identical' : a === undefined ? target : name}</strong>
                        {a ?? b}
                      </>
                    )}
                  </p>
                )}
              </fieldset>
            )
          })}
          {data.contextConflict && (
            <fieldset className="merge-pair">
              <legend>Message context</legend>
              {(['source', 'target'] as const).map((side) => (
                <label key={side}>
                  <input
                    type="radio"
                    name="context"
                    checked={context === side}
                    onChange={() => setContext(side)}
                  />
                  <span>
                    <strong>{side === 'source' ? name : target}</strong>
                    {contextText(data.contexts[side]!)}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
          <button
            className="primary"
            disabled={
              data.conflicts.some((code) => !choices[code]) || (data.contextConflict && !context)
            }
            onClick={() =>
              review(target, { revision: data.revision, choices, ...(context ? { context } : {}) })
            }
          >
            Review merge
          </button>
        </>
      )}
    </>
  )
}
