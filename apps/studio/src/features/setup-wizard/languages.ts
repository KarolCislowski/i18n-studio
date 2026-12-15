export function parseLanguages(source: string, extra: string) {
  const locales = new Set<string>()
  const invalid: string[] = []
  if (!source.trim()) invalid.push('Source language')
  for (const value of [source, ...extra.split(',')]) {
    const tag = value.trim()
    if (!tag) continue
    try {
      locales.add(new Intl.Locale(tag).toString())
    } catch {
      invalid.push(tag)
    }
  }
  return { locales: [...locales], invalid }
}

const names = new Intl.DisplayNames('en', { type: 'language' })
export function languageName(locale: string) {
  try {
    return names.of(locale) ?? locale
  } catch {
    return locale
  }
}
