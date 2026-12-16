import { useState } from 'react'
import { languageName } from './languages'
import { switchDecision } from './languageSwitch'
import { sourceTitle, type Visit } from './routePreferences'
import type { LanguagePolicy } from './resolveLanguage'
import type { RouteRule } from './routeRules'

const messages = {
  signedOut: 'Sign in to save a profile preference.',
  unsupported: 'Choose a supported language.',
  unavailable: 'This rule cannot save a language choice.',
}
const destinations = {
  profile: 'Update the sample profile only.',
  device: 'Remember the choice on the sample device only.',
  url: 'Navigate without changing the profile or device preference.',
}

export default function SwitchPreview({
  policy,
  rule,
  visitor,
  onSwitch,
}: {
  policy: LanguagePolicy
  rule: RouteRule
  visitor: Visit
  onSwitch: (patch: Pick<Visit, 'cookie' | 'profile' | 'prefix' | 'domain'>) => void
}) {
  const [choice, setChoice] = useState('')
  const decision = switchDecision(policy, rule, visitor, choice || policy.defaultLocale)
  const blocked = 'blocked' in decision
  const message = blocked
    ? decision.blocked === 'conflict'
      ? (decision.source === 'default' ? 'Default language' : sourceTitle(decision.source)) +
        ' takes priority. No preference will change.'
      : messages[decision.blocked]
    : destinations[decision.target]
  return (
    <div className="switch-preview">
      <h3>Try the language switcher</h3>
      <label>
        Switch language
        <select value={choice} onChange={(event) => setChoice(event.target.value)}>
          <option value="">Choose a language</option>
          {policy.locales.map((code) => (
            <option key={code} value={code}>
              {languageName(code)} ({code})
            </option>
          ))}
        </select>
      </label>
      <p role="status">{message}</p>
      <button
        type="button"
        disabled={!choice || blocked}
        onClick={() => {
          if (!blocked && choice) {
            onSwitch(decision.patch)
            setChoice('')
          }
        }}
      >
        Simulate switch
      </button>
    </div>
  )
}
