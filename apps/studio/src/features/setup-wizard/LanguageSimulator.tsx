import SwitchPreview from './SwitchPreview'
import { customName, isCustom, sourceTitle, resolvePriority } from './routePreferences'
import { matchRoute, validRoutePath, type RouteRule } from './routeRules'
import { ruleLabel } from './RouteRuleEditor'
import { useState } from 'react'
import { languageName } from './languages'
import { resolveLanguage, type LanguagePolicy } from './resolveLanguage'
import { examplePath } from './strategies'
import { mount, publicPath, type UrlOptions } from './urlPath'

const emptyPreferences = {
  profile: '',
  cookie: '',
  tenant: '',
  custom: {} as Record<string, string>,
}
const reasons = {
  tenant: 'The current organization supplies this language.',
  fixed: 'This route always uses the selected language.',
  domain: 'The domain determines the language.',
  unprefixed: 'An address without a prefix selects the default language.',
  prefix: 'The address specifies a supported language.',
  profile: 'The signed-in user’s profile supplied this language.',
  cookie: 'This device remembers a previous language choice.',
  browser: 'This is the best available match for the browser preferences.',
  default: 'No preference matched. The app uses its default language.',
}

export default function LanguageSimulator({
  policy,
}: {
  policy: LanguagePolicy & UrlOptions & { routeRules?: RouteRule[] }
}) {
  const rules = policy.routeRules
  const [path, setPath] = useState(rules?.[0]?.path ?? examplePath)
  const rule = rules && matchRoute(rules, path)
  const strategy = rule?.strategy ?? policy.strategy
  const valid = validRoutePath(path)
  const [signedIn, setSignedIn] = useState(false)
  const [prefix, setPrefix] = useState('')
  const [browser, setBrowser] = useState('')
  const [domain, setDomain] = useState(policy.domains?.[policy.defaultLocale] ?? '')
  const sources = rule?.strategy === 'priority' ? rule.sources : undefined
  const [organization, setOrganization] = useState<'a' | 'b'>('a')
  const scoped = sources?.includes('tenant')
  const scope = scoped ? organization : 'shared'
  const [preferences, setPreferences] = useState({
    a: emptyPreferences,
    b: emptyPreferences,
    shared: emptyPreferences,
  })
  const { tenant, custom, profile, cookie } = preferences[scope]
  function update(patch: Partial<typeof emptyPreferences>) {
    setPreferences((current) => ({ ...current, [scope]: { ...current[scope], ...patch } }))
  }
  const visitor = { signedIn, profile, cookie, prefix, browser, domain, tenant, custom }
  const { locale, source } =
    rule?.strategy === 'fixed'
      ? { locale: rule.locale, source: 'fixed' as const }
      : rule?.strategy === 'priority'
        ? resolvePriority(policy, rule.sources, visitor)
        : resolveLanguage({ ...policy, strategy: rule?.strategy ?? policy.strategy }, visitor)
  const reason = isCustom(source)
    ? 'The app supplied a language through ' + sourceTitle(source) + '.'
    : reasons[source]
  const address =
    strategy === 'url' ? publicPath(path, locale, policy) : mount(path, policy.basePath)
  const redundant =
    source === 'prefix' && policy.prefix === 'as-needed' && locale === policy.defaultLocale
  const options = policy.locales.map((code) => (
    <option key={code} value={code}>
      {languageName(code)} ({code})
    </option>
  ))

  return (
    <section className="simulator">
      <h2>Try a visit</h2>
      <p>
        Change the sample preferences to see which language wins. These choices stay out of your
        plan.
      </p>
      {rules && (
        <div className="rule-list">
          <h3>Try a rule</h3>
          {rules.map((item) => (
            <button type="button" key={item.scope + item.path} onClick={() => setPath(item.path)}>
              {ruleLabel(item)}
            </button>
          ))}
        </div>
      )}
      {sources && (
        <div className="priority-preview">
          <h3>Priority order</h3>
          <p role="group" aria-label="Priority order">
            {[...sources.map(sourceTitle), 'Default language'].join(' → ')}
          </p>
        </div>
      )}
      <div className="fields">
        {rules && (
          <label>
            Visit path
            <input
              value={path}
              onChange={(e) => setPath(e.target.value)}
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
        )}
        {scoped && (
          <label>
            Sample organization
            <select
              value={organization}
              onChange={(event) => setOrganization(event.target.value === 'a' ? 'a' : 'b')}
            >
              <option value="a">Organization A</option>
              <option value="b">Organization B</option>
            </select>
          </label>
        )}
        {scoped && (
          <label>
            Organization language
            <select value={tenant} onChange={(event) => update({ tenant: event.target.value })}>
              <option value="">No preference</option>
              {options}
            </select>
          </label>
        )}
        {sources?.map((item) => {
          const name = customName(item)
          if (!name) return null
          return (
            <label key={name}>
              Custom language from {name}
              <select
                value={Object.hasOwn(custom, name) ? custom[name] : ''}
                onChange={(event) => update({ custom: { ...custom, [name]: event.target.value } })}
              >
                <option value="">No value</option>
                {options}
              </select>
            </label>
          )
        })}
        {(strategy === 'profile' || sources?.includes('profile')) && (
          <>
            <label className="session">
              <input
                type="checkbox"
                checked={signedIn}
                onChange={(event) => setSignedIn(event.target.checked)}
              />{' '}
              Signed in
            </label>
            <label>
              Profile language
              <select
                disabled={!signedIn}
                value={profile}
                onChange={(event) => update({ profile: event.target.value })}
              >
                <option value="">No preference</option>
                {options}
              </select>
            </label>
          </>
        )}
        {strategy === 'url' && policy.prefix === 'domain' && (
          <label>
            Visit domain
            <select value={domain} onChange={(event) => setDomain(event.target.value)}>
              {policy.locales.map((code) => (
                <option key={code}>{policy.domains?.[code]}</option>
              ))}
            </select>
          </label>
        )}
        {strategy === 'url' && policy.prefix !== 'domain' && (
          <label>
            URL prefix
            <select value={prefix} onChange={(event) => setPrefix(event.target.value)}>
              <option value="">No prefix</option>
              {policy.locales.map((code) => (
                <option key={code} value={code}>
                  /{code}
                </option>
              ))}
            </select>
          </label>
        )}
        {strategy !== 'fixed' && (
          <>
            {(!sources || sources.includes('cookie')) && (
              <label>
                Remembered language
                <select value={cookie} onChange={(event) => update({ cookie: event.target.value })}>
                  <option value="">No cookie</option>
                  {options}
                </select>
              </label>
            )}
            {(!sources || sources.includes('browser')) && (
              <label>
                Browser languages
                <input
                  value={browser}
                  onChange={(event) => setBrowser(event.target.value)}
                  placeholder="e.g. sv-SE, en"
                  list="sample-languages"
                  spellCheck={false}
                />
                <datalist id="sample-languages">{options}</datalist>
              </label>
            )}
          </>
        )}
      </div>
      {valid && rule?.switcher && (
        <SwitchPreview
          key={JSON.stringify([path, scope, signedIn])}
          rule={rule}
          policy={policy}
          visitor={visitor}
          onSwitch={(patch) => {
            if (patch.prefix !== undefined) setPrefix(patch.prefix)
            else if (patch.domain !== undefined) setDomain(patch.domain)
            else update(patch)
          }}
        />
      )}
      {!valid ? (
        <p role="alert">
          Enter an application path such as /projects/42 without a query or fragment.
        </p>
      ) : (
        <output aria-label="Selected language">
          {rules && <span>{rule ? 'Matched ' + ruleLabel(rule) : 'Using the main strategy.'}</span>}
          <strong>
            {languageName(locale)} ({locale})
          </strong>
          <code>{address}</code>
          <span>
            {redundant
              ? 'The default language prefix is redundant. Redirect to the address shown.'
              : reason}
          </span>
        </output>
      )}
    </section>
  )
}
