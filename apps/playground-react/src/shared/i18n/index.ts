import sv from './sv.json'
import pl from './pl.json'

const catalogs = { sv, pl }
export type Language = keyof typeof catalogs

export function localize(language: Language) {
  const prices = new Intl.NumberFormat(language, {
    style: 'currency',
    currency: 'SEK',
    maximumFractionDigits: 0,
  })
  const regions = new Intl.DisplayNames(language, { type: 'region' })
  return {
    copy: catalogs[language].views.shop,
    price: prices.format,
    country: (code: string) => regions.of(code) ?? code,
  }
}
export type Labels = ReturnType<typeof localize>
