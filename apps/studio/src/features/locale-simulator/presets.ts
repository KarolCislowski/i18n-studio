import type { RegionalSettings } from 'dev-i18n-studio'
function preset(
  region: string,
  timeZone: string,
  currency: string,
  hourCycle: RegionalSettings['hourCycle'] = 'h23',
  direction: RegionalSettings['direction'] = 'ltr',
): RegionalSettings {
  return { region, timeZone, currency, hourCycle, direction }
}
export const initial = preset('sv-SE', 'Europe/Stockholm', 'SEK')
export const presets = [
  initial,
  preset('pl-PL', 'Europe/Warsaw', 'PLN'),
  preset('en-US', 'America/New_York', 'USD', 'h12'),
  preset('en-GB', 'Europe/London', 'GBP'),
  preset('de-DE', 'Europe/Berlin', 'EUR'),
  preset('fr-FR', 'Europe/Paris', 'EUR'),
  preset('ja-JP', 'Asia/Tokyo', 'JPY'),
  preset('ar-EG', 'Africa/Cairo', 'EGP', 'h12', 'rtl'),
]
const names = new Intl.DisplayNames('en', { type: 'language' })
export const regions = presets.map(({ region }) => ({ region, name: names.of(region) ?? region }))
export const currencies = Intl.supportedValuesOf('currency')
export const zones = ['UTC', ...Intl.supportedValuesOf('timeZone')]
