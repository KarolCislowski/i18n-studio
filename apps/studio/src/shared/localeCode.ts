const names = new Intl.DisplayNames('en', { type: 'language', fallback: 'none' })

export function localeCode(value: unknown) {
  if (typeof value !== 'string' || value.length > 80) return
  try {
    const locale = new Intl.Locale(value.trim())
    if (
      locale.baseName !== locale.toString() ||
      !names.of(locale.language) ||
      /^(con|prn|aux|nul|profile)$/i.test(locale.baseName)
    )
      return
    return locale.baseName
  } catch {
    return
  }
}
