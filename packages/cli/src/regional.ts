export type RegionalSettings = {
  region: string
  timeZone: string
  currency: string
  direction: 'ltr' | 'rtl'
  hourCycle: 'h12' | 'h23'
}

export function regionalPreview(input: unknown): RegionalSettings | undefined {
  if (
    process.env.NODE_ENV !== 'development' ||
    !process.env.I18N_STUDIO_ORIGIN ||
    typeof input !== 'string' ||
    input.length > 512
  )
    return
  try {
    const raw: unknown = JSON.parse(input)
    if (
      !raw ||
      typeof raw !== 'object' ||
      !('region' in raw) ||
      !('timeZone' in raw) ||
      !('currency' in raw) ||
      !('direction' in raw) ||
      !('hourCycle' in raw)
    )
      return
    const { region, timeZone, currency, direction, hourCycle } = raw
    if (
      typeof region !== 'string' ||
      !new Intl.Locale(region).region ||
      !Intl.DateTimeFormat.supportedLocalesOf(region).length ||
      typeof timeZone !== 'string' ||
      typeof currency !== 'string' ||
      !Intl.supportedValuesOf('currency').includes(currency) ||
      (direction !== 'ltr' && direction !== 'rtl') ||
      (hourCycle !== 'h12' && hourCycle !== 'h23')
    )
      return
    // Browser and server ICU versions may list different names for the same zone.
    new Intl.DateTimeFormat(region, { timeZone })
    return { region, timeZone, currency, direction, hourCycle }
  } catch {
    // Invalid JSON and invalid Intl options leave the application's defaults in place.
    return
  }
}
