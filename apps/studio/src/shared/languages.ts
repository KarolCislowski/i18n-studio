export const languages = { pl: 'Polish', sv: 'Swedish' }
export const locales = Object.keys(languages)
export function languageName(locale: string) {
  return Object.entries(languages).find(([code]) => code === locale)?.[1] ?? locale
}
