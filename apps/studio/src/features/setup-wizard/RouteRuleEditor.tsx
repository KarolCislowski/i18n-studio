import SwitchSettings from './SwitchSettings'
import { useState } from 'react'
import { presets, starterRules } from './routePresets'
import SourcePriority from './SourcePriority'
import { languageName } from './languages'
import { strategies } from './strategies'
import type { RouteRule } from './routeRules'

const choices = [
  ...strategies,
  { id: 'priority', title: 'Source priority' },
  { id: 'fixed', title: 'Fixed language' },
] as const

export function ruleLabel(rule: RouteRule) {
  const name =
    rule.strategy === 'fixed'
      ? languageName(rule.locale)
      : choices.find((item) => item.id === rule.strategy)?.title
  return rule.path + ' · ' + (rule.scope === 'exact' ? 'Page' : 'Section') + ' · ' + name
}

export default function RouteRuleEditor({
  rules,
  locales,
  onChange,
}: {
  rules: RouteRule[]
  locales: string[]
  onChange: (rules: RouteRule[]) => void
}) {
  const [preset, setPreset] = useState<(typeof presets)[number]>('Website')
  const suggestions = starterRules(preset, rules)
  return (
    <details className="route-rules url-settings" open={rules.length > 0}>
      <summary>Route rules</summary>
      <p>
        Override the main strategy for a page or a whole section. A page wins over a section, then
        the longest matching section wins.
      </p>
      <p>
        Use paths like /dashboard without a language prefix or base path. URL rules use the main URL
        settings or require a prefix by default. Review generated files before applying rules to a
        supported project.
      </p>
      <div className="starter-rules">
        <label>
          Starter preset
          <select
            value={preset}
            onChange={(e) => {
              const next = presets.find((name) => name === e.target.value)
              if (next) setPreset(next)
            }}
          >
            {presets.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <p>Keep existing paths and the main strategy. Edit any suggested rule after adding it.</p>
        {suggestions.map((rule) => (
          <p key={rule.path}>{ruleLabel(rule)}</p>
        ))}
        {!suggestions.length && <p>All suggested paths already have rules.</p>}
        <button
          type="button"
          disabled={!suggestions.length}
          onClick={() => onChange([...rules, ...suggestions])}
        >
          Add suggested rules
        </button>
      </div>
      {rules.map((rule, i) => {
        const number = i + 1
        const { path, scope } = rule
        function update(next: RouteRule) {
          onChange(rules.map((item, index) => (index === i ? next : item)))
        }
        return (
          <fieldset key={i}>
            <legend>Rule {number}</legend>
            <div className="fields">
              <label>
                Path {number}
                <input
                  value={path}
                  placeholder="/dashboard"
                  autoCapitalize="none"
                  spellCheck={false}
                  onChange={(e) => update({ ...rule, path: e.target.value })}
                />
              </label>
              <label>
                Scope {number}
                <select
                  value={scope}
                  onChange={(e) =>
                    update({ ...rule, scope: e.target.value === 'exact' ? 'exact' : 'section' })
                  }
                >
                  <option value="section">Page and subpages</option>
                  <option value="exact">This page only</option>
                </select>
              </label>
              <label>
                Strategy {number}
                <select
                  value={rule.strategy}
                  onChange={(e) => {
                    const strategy = choices.find((item) => item.id === e.target.value)?.id
                    if (strategy)
                      update(
                        strategy === 'priority'
                          ? { path, scope, strategy, sources: ['profile', 'cookie', 'browser'] }
                          : strategy === 'fixed'
                            ? { path, scope, strategy, locale: locales[0] ?? '' }
                            : { path, scope, strategy },
                      )
                  }}
                >
                  {choices.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </label>
              {rule.strategy === 'fixed' && (
                <label>
                  Fixed language {number}
                  <select
                    value={rule.locale}
                    onChange={(e) => update({ ...rule, locale: e.target.value })}
                  >
                    {!locales.includes(rule.locale) && (
                      <option value={rule.locale}>Choose a language</option>
                    )}
                    {locales.map((code) => (
                      <option key={code} value={code}>
                        {languageName(code)} ({code})
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {rule.strategy === 'priority' && (
              <SourcePriority
                sources={rule.sources}
                onChange={(sources) => update({ ...rule, sources })}
              />
            )}
            <SwitchSettings rule={rule} number={number} onChange={update} />
            <button type="button" onClick={() => onChange(rules.filter((_, index) => index !== i))}>
              Remove rule {number}
            </button>
          </fieldset>
        )
      })}
      <button
        type="button"
        onClick={() => onChange([...rules, { path: '', scope: 'section', strategy: 'browser' }])}
      >
        Add rule
      </button>
    </details>
  )
}
