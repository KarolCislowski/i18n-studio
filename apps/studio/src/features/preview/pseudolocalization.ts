export const pseudoModes = [
  ['off', 'Original text'],
  ['accent', 'Accented'],
  ['expand', 'Longer text'],
  ['keys', 'Show keys'],
  ['missing', 'Mark missing'],
  ['rtl', 'Right to left'],
] as const

export function previewUrl(url: string, mode: string) {
  if (mode === 'off') return url
  const target = new URL(url)
  target.searchParams.set('__i18nStudio', mode)
  return target.href
}
