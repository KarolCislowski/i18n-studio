import { languages as names, locales } from '../../shared/languages'
type Locale = keyof typeof names
export type LanguageState = {
  type: 'i18n:language'
  mode: Locale | 'profile'
  profileLocale: Locale
  pseudolocalization?: boolean
  localeSimulator?: boolean
  requestSampleKeys?: string[] | undefined
  comparison?: boolean
}

export function isLanguageState(data: unknown): data is LanguageState {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    data.type === 'i18n:language' &&
    (!('pseudolocalization' in data) || typeof data.pseudolocalization === 'boolean') &&
    (!('localeSimulator' in data) || typeof data.localeSimulator === 'boolean') &&
    (!('comparison' in data) || typeof data.comparison === 'boolean') &&
    (!('requestSampleKeys' in data) ||
      data.requestSampleKeys === undefined ||
      (Array.isArray(data.requestSampleKeys) &&
        data.requestSampleKeys.every((k) => typeof k === 'string'))) &&
    'mode' in data &&
    (data.mode === 'profile' || (typeof data.mode === 'string' && locales.includes(data.mode))) &&
    'profileLocale' in data &&
    typeof data.profileLocale === 'string' &&
    locales.includes(data.profileLocale)
  )
}

export default function LanguagePreview({
  state,
  onChange,
}: {
  state: LanguageState
  onChange: (mode: string) => void
}) {
  return (
    <label className="preview-language">
      Preview language
      <select value={state.mode} onChange={(event) => onChange(event.target.value)}>
        <option value="profile">Profile · {names[state.profileLocale]}</option>
        {Object.entries(names).map(([code, label]) => (
          <option key={code} value={code}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}
