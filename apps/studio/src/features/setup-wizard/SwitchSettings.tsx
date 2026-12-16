import { switchLabels, switchOptions } from './languageSwitch'
import type { RouteRule } from './routeRules'

export default function SwitchSettings({
  rule,
  number,
  onChange,
}: {
  rule: RouteRule
  number: number
  onChange: (rule: RouteRule) => void
}) {
  const options = switchOptions(rule)
  if (!options.length && !rule.switcher) return <p>This rule has no writable language source.</p>
  return (
    <div className="switch-settings">
      <label>
        Language switcher {number}
        <select
          value={rule.switcher ?? ''}
          onChange={(event) => {
            const mode = options.find((option) => option === event.target.value)
            const next = { ...rule }
            if (mode) next.switcher = mode
            else delete next.switcher
            onChange(next)
          }}
        >
          <option value="">Off</option>
          {rule.switcher && !options.includes(rule.switcher) && (
            <option disabled value={rule.switcher}>
              Unavailable after source changes
            </option>
          )}
          {options.map((option) => (
            <option key={option} value={option}>
              {switchLabels[option]}
            </option>
          ))}
        </select>
      </label>
      {rule.switcher && (
        <p>
          Only an explicit choice changes this destination. Higher-priority sources can block a
          change. Try it on Review.
        </p>
      )}
    </div>
  )
}
