import { useEffect, useState } from 'react'
import { mediaRequest } from '../../shared/catalog'
import { record } from '../../shared/metadata'
import { FileReview } from '../file-review'
import { readLibrary, type Snapshot } from './coverage'

type Props = { busy: boolean; wait: (value: boolean) => void }
export function MarketSettings({ busy, wait }: Props) {
  const [snapshot, load] = useState<Snapshot>()
  const [error, fail] = useState('')
  const [version, refresh] = useState(0)
  const [id, setId] = useState('')
  const [name, setName] = useState('')
  const [action, choose] = useState<'add' | 'rename' | 'remove'>('add')
  const [token, review] = useState('')
  function reset() {
    choose('add')
    setName('')
    setId('')
    review('')
    fail('')
  }
  function reload() {
    reset()
    load(undefined)
    refresh((v) => v + 1)
  }
  useEffect(() => {
    let active = true
    mediaRequest('list', {})
      .then(readLibrary)
      .then((value) => {
        if (active) load(value)
      })
      .catch((e) => {
        if (active) fail(e instanceof Error ? e.message : 'Could not load markets.')
      })
    return () => {
      active = false
    }
  }, [version])
  async function submit() {
    if (busy) return
    wait(true)
    fail('')
    try {
      if (token) {
        await mediaRequest('apply', token)
        window.dispatchEvent(new Event('studio:markets'))
        reload()
        return
      }
      const result = await mediaRequest('markets', {
        revision: snapshot?.revision,
        action,
        id,
        name: name.trim(),
      })
      if (!record(result) || typeof result.token !== 'string') throw Error('Invalid market review.')
      review(result.token)
    } catch (e) {
      review('')
      fail(e instanceof Error ? e.message : 'Could not save market.')
    } finally {
      wait(false)
    }
  }
  return (
    <form
      className="media-form"
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
    >
      <p>
        Markets select regional media independently of language. Your app passes the market ID to
        its media helpers.
      </p>
      {snapshot && !snapshot.markets && (
        <p>
          Preview the helper upgrade in your app with <code>dev-i18n-studio media upgrade</code>{' '}
          before adding markets.
        </p>
      )}
      {snapshot?.markets && (
        <>
          <fieldset disabled={busy || !!token}>
            <legend>Project markets</legend>
            {!snapshot.markets.length && (
              <small>No markets yet. Add one to enable overrides in Media Library.</small>
            )}
            {snapshot.markets.map((item) => {
              const used = Object.values(snapshot.manifest).filter(
                (entry) => entry.markets?.[item.id],
              ).length
              return (
                <div key={item.id} className="market-row">
                  <strong>
                    {item.name}
                    <small>
                      {item.id} · {used} overrides
                    </small>
                  </strong>
                  {(['rename', 'remove'] as const).map((mode) => {
                    const label = mode === 'rename' ? 'Rename' : 'Remove'
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={mode === 'remove' && !!used}
                        aria-label={label + ' ' + item.name}
                        onClick={() => {
                          reset()
                          choose(mode)
                          setId(item.id)
                          setName(item.name)
                        }}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              )
            })}
            <small>
              Remove all overrides in Media Library before removing a market. Check your app for
              references to its ID.
            </small>
            <strong>
              {action === 'add'
                ? 'Add market'
                : action === 'rename'
                  ? 'Rename market'
                  : 'Remove market'}
            </strong>
            <label>
              Market ID
              <input
                required
                readOnly={action !== 'add'}
                value={id}
                placeholder="se"
                pattern="[a-z][a-z0-9\\-]{0,62}"
                onChange={(e) => setId(e.target.value)}
              />
            </label>
            <small>
              Start with a lowercase letter. Use lowercase letters, digits and hyphens only, up to
              63 characters. IDs are permanent.
            </small>
            <label>
              Display name
              <input
                required
                readOnly={action === 'remove'}
                value={name}
                maxLength={100}
                placeholder="Sweden"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          </fieldset>
          {token && <FileReview token={token} />}
          <footer>
            {(token || action !== 'add') && (
              <button type="button" disabled={busy} onClick={() => (token ? review('') : reset())}>
                {token ? 'Back' : 'Cancel'}
              </button>
            )}
            <button type="submit" disabled={busy || !id || !name.trim()}>
              {token ? 'Apply changes' : 'Preview changes'}
            </button>
          </footer>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {!token && (
        <button type="button" disabled={busy} onClick={reload}>
          Reload markets
        </button>
      )}
    </form>
  )
}
