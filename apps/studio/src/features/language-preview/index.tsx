import { languages as names } from '../../shared/languages'
type Locale = keyof typeof names
export type LanguageState = {
  type: 'i18n:language'
  mode: Locale | 'profile'
  profileLocale: Locale
}

export function isLanguageState(data: unknown): data is LanguageState {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    data.type === 'i18n:language' &&
    'mode' in data &&
    (data.mode === 'profile' || data.mode === 'sv' || data.mode === 'pl') &&
    'profileLocale' in data &&
    (data.profileLocale === 'sv' || data.profileLocale === 'pl')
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
        <option value="pl">Polish</option>
        <option value="sv">Swedish</option>
      </select>
    </label>
  )
}
