import { useId } from 'react'
import type { ProfileFunction } from '../../../server/setup/profileFunctions'
import type { PrefixPolicy } from './resolveLanguage'
import { publicPath } from './urlPath'
import { languageName } from './languages'
import { examplePath, strategies, type Strategy } from './strategies'

const popular = ['en', 'pl', 'sv', 'de', 'fr', 'es', 'it', 'pt', 'ar', 'ja']
type Props = {
  source: string
  extra: string
  locales: string[]
  fallback: string
  strategy: Strategy
  prefix: PrefixPolicy
  onPrefix: (mode: PrefixPolicy) => void
  writers: ProfileFunction[]
  profileWriter: string
  onProfileWriter: (value: string) => void
  lookups: ProfileFunction[]
  profileLookup: string
  onProfileLookup: (value: string) => void
  onSource: (value: string) => void
  onExtra: (value: string) => void
  onDefault: (value: string) => void
  onStrategy: (value: Strategy) => void
}
export default function Preferences({
  source,
  extra,
  locales,
  fallback,
  strategy,
  prefix,
  onPrefix,
  writers,
  profileWriter,
  onProfileWriter,
  lookups,
  profileLookup,
  onProfileLookup,
  onSource,
  onExtra,
  onDefault,
  onStrategy,
}: Props) {
  return (
    <>
      <p>
        Start with the language your app uses today. Add language codes separated by commas, such as
        pl, sv or en-GB.
      </p>
      <div className="fields">
        <label>
          Source language
          <input
            list="languages"
            value={source}
            onChange={(event) => onSource(event.target.value)}
            placeholder="en"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        <label>
          Additional languages
          <input
            value={extra}
            onChange={(event) => onExtra(event.target.value)}
            placeholder="pl, sv"
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        <label>
          Default language
          <select value={fallback} onChange={(event) => onDefault(event.target.value)}>
            {locales.map((code) => (
              <option key={code} value={code}>
                {languageName(code)} ({code})
              </option>
            ))}
          </select>
        </label>
      </div>
      <datalist id="languages">
        {popular.map((code) => (
          <option key={code} value={code}>
            {languageName(code)}
          </option>
        ))}
      </datalist>
      <div className="quick">
        {popular
          .filter((code) => code !== source.trim().toLowerCase())
          .map((code) => {
            const entries = extra
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean)
            const selected = entries.some((item) => item.toLowerCase() === code)
            return (
              <button
                key={code}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  onExtra(
                    (selected
                      ? entries.filter((item) => item.toLowerCase() !== code)
                      : [...entries, code]
                    ).join(', '),
                  )
                }
              >
                {languageName(code)}
              </button>
            )
          })}
      </div>
      <fieldset>
        <legend>How should your app choose a language?</legend>
        {strategies.map((item) => (
          <label className="strategy" key={item.id}>
            <input
              type="radio"
              name="strategy"
              checked={strategy === item.id}
              onChange={() => onStrategy(item.id)}
            />
            <item.icon />
            <span>
              <strong>{item.title}</strong>
              {item.detail}
            </span>
            <code>
              {item.id === 'url'
                ? publicPath(examplePath, fallback, { prefix, defaultLocale: fallback })
                : examplePath}
            </code>
          </label>
        ))}
      </fieldset>
      {strategy === 'url' && (
        <section className="dependency-review">
          <label>
            <strong>Prefix policy</strong>
            <select
              value={prefix}
              onChange={(event) =>
                onPrefix(event.target.value === 'as-needed' ? 'as-needed' : 'always')
              }
              aria-describedby="prefix-help"
            >
              <option value="always">Prefix every language</option>
              <option value="as-needed">Skip the default language</option>
            </select>
          </label>
          <p id="prefix-help">
            {prefix === 'always'
              ? 'A visit without a prefix uses the remembered language, browser preferences or the default.'
              : 'An address without a prefix always opens in the default language, even when the visitor prefers another language.'}
          </p>
        </section>
      )}
      {strategy === 'profile' && (
        <section className="dependency-review profile-lookup">
          <ProfileSelect
            label="Profile language function"
            value={profileLookup}
            onChange={onProfileLookup}
            options={lookups}
            placeholder="Connect manually later"
            help={
              lookups.length
                ? 'Choose a server function that reads the current session without arguments. It should return a language code or null for guests. Studio checks the signature only.'
                : 'No compatible TypeScript function found. Studio will generate getProfileLocale.ts for you to connect.'
            }
          />
          <ProfileSelect
            label="Save profile language"
            value={profileWriter}
            onChange={onProfileWriter}
            options={writers}
            placeholder="Read only"
            disabled={!lookups.some((item) => item.id === profileLookup)}
            help={
              !profileLookup
                ? 'Choose a profile language function first to enable saving.'
                : writers.length
                  ? 'Choose a server function that checks the session and saves the language for the signed-in user. Your settings form must call the generated helper.'
                  : 'No compatible save function found. Export a server function such as saveUserLocale(locale: string): Promise<boolean>.'
            }
          />
        </section>
      )}
    </>
  )
}

function ProfileSelect({
  label,
  value,
  onChange,
  options,
  placeholder,
  disabled,
  help,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: ProfileFunction[]
  placeholder: string
  disabled?: boolean
  help: string
}) {
  const id = useId()
  return (
    <div>
      <label>
        <strong>{label}</strong>
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={id}
          disabled={disabled}
        >
          <option value="">{placeholder}</option>
          {value && !options.some((item) => item.id === value) && (
            <option value={value} disabled>
              Function changed — choose again
            </option>
          )}
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.path}
            </option>
          ))}
        </select>
      </label>
      <p id={id}>{help}</p>
    </div>
  )
}
