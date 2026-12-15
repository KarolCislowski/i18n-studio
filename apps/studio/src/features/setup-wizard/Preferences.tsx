import { strategies, type Strategy } from './strategies'

const popular = ['en', 'pl', 'sv', 'de', 'fr', 'es', 'it', 'pt', 'ar', 'ja']
const names = new Intl.DisplayNames('en', { type: 'language' })
function languageName(locale: string) {
  try {
    return names.of(locale) ?? locale
  } catch {
    return locale
  }
}
type Props = {
  source: string
  extra: string
  locales: string[]
  fallback: string
  strategy: Strategy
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
            <code>{item.example.replace('{locale}', fallback)}</code>
          </label>
        ))}
      </fieldset>
    </>
  )
}
