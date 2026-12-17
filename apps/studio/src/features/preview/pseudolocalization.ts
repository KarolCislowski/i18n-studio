import type { RegionalSettings } from 'dev-i18n-studio'
export const pseudoModes = [
  ['off', 'Original text'],
  ['accent', 'Accented'],
  ['expand', 'Longer text'],
  ['keys', 'Show keys'],
  ['missing', 'Mark missing'],
  ['rtl', 'Right to left'],
] as const

export function previewUrl(
  url: string,
  mode: string,
  regional?: RegionalSettings,
  sample?: string,
) {
  if (mode === 'off' && !regional && !sample) return url
  const target = new URL(url)
  if (mode !== 'off') target.searchParams.set('__i18nStudio', mode)
  if (regional) target.searchParams.set('__i18nRegion', JSON.stringify(regional))
  if (sample) target.searchParams.set('__i18nSample', sample)
  return target.href
}
