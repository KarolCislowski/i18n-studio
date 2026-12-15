import { useState } from 'react'
import { languageName } from './languages'
import { resolveLanguage, type LanguagePolicy } from './resolveLanguage'
import { examplePath } from './strategies'
import { publicPath, type UrlOptions } from './urlPath'

const reasons = {
  domain: 'The domain determines the language.',
  unprefixed: 'An address without a prefix selects the default language.',
  prefix: 'The address specifies a supported language.',
  profile: 'The signed-in user’s profile takes priority over this device.',
  cookie: 'This device remembers a previous language choice.',
  browser: 'This is the best available match for the browser preferences.',
  default: 'No preference matched. The app uses its default language.',
}

export default function LanguageSimulator({ policy }: { policy: LanguagePolicy & UrlOptions }) {
  const [signedIn, setSignedIn] = useState(false)
  const [profile, setProfile] = useState('')
  const [cookie, setCookie] = useState('')
  const [prefix, setPrefix] = useState('')
  const [browser, setBrowser] = useState('')
  const [domain, setDomain] = useState(policy.domains?.[policy.defaultLocale] ?? '')
  const { locale, source } = resolveLanguage(policy, {
    signedIn,
    profile,
    cookie,
    prefix,
    browser,
    domain,
  })
  const address = policy.strategy === 'url' ? publicPath(examplePath, locale, policy) : examplePath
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
      <div className="fields">
        {policy.strategy === 'profile' && (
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
                onChange={(event) => setProfile(event.target.value)}
              >
                <option value="">No preference</option>
                {options}
              </select>
            </label>
          </>
        )}
        {policy.prefix === 'domain' && (
          <label>
            Visit domain
            <select value={domain} onChange={(event) => setDomain(event.target.value)}>
              {policy.locales.map((code) => (
                <option key={code}>{policy.domains?.[code]}</option>
              ))}
            </select>
          </label>
        )}
        {policy.strategy === 'url' && policy.prefix !== 'domain' && (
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
        <label>
          Remembered language
          <select value={cookie} onChange={(event) => setCookie(event.target.value)}>
            <option value="">No cookie</option>
            {options}
          </select>
        </label>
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
      </div>
      <output aria-label="Selected language">
        <strong>
          {languageName(locale)} ({locale})
        </strong>
        <code>{address}</code>
        <span>
          {redundant
            ? 'The default language prefix is redundant. Redirect to the address shown.'
            : reasons[source]}
        </span>
      </output>
    </section>
  )
}
