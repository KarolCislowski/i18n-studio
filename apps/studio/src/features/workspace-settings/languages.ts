import { localeCode } from '../../shared/localeCode'

const names = new Intl.DisplayNames('en', { type: 'language' })
export function describeLanguage(code: string) {
  try {
    const english = names.of(code) ?? code
    const native = new Intl.DisplayNames(code, { type: 'language' }).of(code) ?? english
    return { code, english, native }
  } catch {
    return { code, english: code, native: code }
  }
}

// Offer common variants and accept other supported locale codes directly.
const suggestions =
  'af am ar ar-EG ar-SA as az be bg bn bs ca cs cy da de de-AT de-CH de-DE el en en-AU en-CA en-GB en-IN en-US es es-AR es-ES es-MX es-419 et eu fa fi fil fr fr-CA fr-CH fr-FR ga gl gu he hi hr hu hy id is it it-IT ja ka kk km kn ko lt lv mk ml mn mr ms mt nb ne nl nl-BE nn no pa pl pl-PL pt pt-BR pt-PT ro ru sk sl sq sr sr-Latn sv sv-SE sw ta te th tr uk ur uz vi zh zh-CN zh-HK zh-TW zh-Hans zh-Hant'
    .split(' ')
    .map(describeLanguage)
function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
export function languageOptions(query: string, locales: string[]) {
  const text = normalize(query.trim())
  const code = localeCode(query)
  const exact = code ? describeLanguage(code) : null
  const choices = exact ? [exact, ...suggestions.filter((item) => item.code !== code)] : suggestions
  return choices.filter(
    (item) =>
      !locales.some((existing) => existing.toLowerCase() === item.code.toLowerCase()) &&
      (item.code === code ||
        [item.code, item.english, item.native].some((label) => normalize(label).includes(text))),
  )
}

export function coverage(rows: { values: Record<string, string> }[], locale: string) {
  const count = rows.filter((row) => row.values[locale]?.trim()).length
  return {
    count,
    total: rows.length,
    percent: rows.length ? Math.floor((count * 100) / rows.length) : null,
  }
}
