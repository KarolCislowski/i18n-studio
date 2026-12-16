import { regionalPreview } from 'dev-i18n-studio/next'

// Stockholm switches to daylight saving time between these two instants.
const instants = ['2026-03-29T00:30:00Z', '2026-03-29T01:30:00Z']

export function regionalSample(input: unknown) {
  const settings = regionalPreview(input)
  if (!settings) return
  const { region, timeZone, currency, direction, hourCycle } = settings
  const dateTime = new Intl.DateTimeFormat(region, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
    hourCycle,
  })
  const money = new Intl.NumberFormat(region, { style: 'currency', currency })
  return {
    direction,
    price: money.format(99),
    times: instants.map((instant) => ({ instant, text: dateTime.format(new Date(instant)) })),
  }
}
