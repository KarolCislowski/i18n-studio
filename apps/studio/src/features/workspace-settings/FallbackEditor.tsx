import { HelpLink } from '../../shared/HelpLink'
import { fallbackChain } from '../../shared/fallbacks'
import { describeLanguage } from './languages'

type Props = {
  locales: string[]
  drafts: string[]
  links: Record<string, string>
  next: Record<string, string>
  change: (links: Record<string, string>) => void
  busy: boolean
  back: () => void
  review: (changes: Record<string, string | null>) => void
}

export function FallbackEditor({
  locales,
  drafts,
  links,
  next,
  change,
  busy,
  back,
  review,
}: Props) {
  const changes = Object.fromEntries(
    locales.filter((code) => next[code] !== links[code]).map((code) => [code, next[code] ?? null]),
  )
  const dirty = Object.keys(changes).length > 0
  const active = locales.filter((code) => !drafts.includes(code))
  const chains = Object.fromEntries(locales.map((code) => [code, fallbackChain(code, next)]))
  const names = Object.fromEntries(locales.map((code) => [code, describeLanguage(code).english]))
  return (
    <>
      <h3>Fallbacks</h3>
      <HelpLink topic="fallbacks" />
      <p>
        Choose the next language to try for a missing or blank message. Only active languages can
        supply translations. Catalogs and coverage stay unchanged.
      </p>
      <ul className="language-list fallback-list">
        {locales.map((code) => {
          const chain = chains[code]!
          return (
            <li key={code}>
              <div>
                <strong>{names[code]}</strong> <code>{code}</code>
                {drafts.includes(code) && <small>Draft</small>}
              </div>
              <select
                aria-label={'Fallback for ' + code}
                disabled={busy}
                value={next[code] ?? ''}
                onChange={(event) => {
                  const target = event.target.value
                  const updated = { ...next }
                  if (target) updated[code] = target
                  else delete updated[code]
                  change(updated)
                }}
              >
                <option value="">None</option>
                {active
                  .filter((candidate) => candidate !== code)
                  .map((candidate) => (
                    <option
                      key={candidate}
                      value={candidate}
                      disabled={chains[candidate]!.includes(code)}
                    >
                      {names[candidate]} ({candidate})
                    </option>
                  ))}
              </select>
              {chain.length > 1 && <div className="fallback-path">{chain.join(' → ')}</div>}
            </li>
          )
        })}
      </ul>
      <p>Options that would create a cycle are disabled.</p>
      <footer>
        <button type="button" disabled={busy} onClick={back}>
          Back
        </button>
        {dirty && (
          <button type="button" disabled={busy} onClick={() => change(links)}>
            Reset
          </button>
        )}
        <button
          type="button"
          className="primary"
          disabled={!dirty || busy}
          onClick={() => review(changes)}
        >
          Review changes
        </button>
      </footer>
    </>
  )
}
