/// <reference lib="es2025.intl" />

export type Values = Record<string, string>
type Field = {
  name: string
  label: string
  initial: string
  type: string
  options?: readonly string[]
}
function field(name: string, label: string, initial: string, type = 'number'): Field {
  return { name, label, initial, type }
}
function choice(name: string, label: string, options: readonly [string, ...string[]]): Field {
  return { ...field(name, label, options[0], 'select'), options }
}
const instant = [
  field('instant', 'Instant (UTC)', '2026-03-29T01:30', 'datetime-local'),
  choice('timeZone', 'Time zone', [
    'Europe/Warsaw',
    'Europe/Stockholm',
    'America/New_York',
    'Asia/Tokyo',
    'UTC',
  ]),
]
const relativeUnits = ['day', 'hour', 'minute', 'second', 'week', 'month', 'year'] as const
const listTypes = ['conjunction', 'disjunction'] as const
export const presets = {
  number: { label: 'Number', fields: [field('value', 'Value', '12345.6')] },
  currency: {
    label: 'Currency',
    fields: [
      field('amount', 'Amount', '12345.6'),
      field('currency', 'Currency code', 'SEK', 'text'),
    ],
  },
  percent: { label: 'Percentage', fields: [field('percent', 'Percentage', '12.5')] },
  unit: {
    label: 'Measurement',
    fields: [
      field('value', 'Value', '2'),
      choice('unit', 'Unit', ['kilometer', 'meter', 'liter', 'kilogram', 'celsius', 'mile']),
    ],
  },
  numberRange: {
    label: 'Number range',
    fields: [field('start', 'Start', '3'), field('end', 'End', '8')],
  },
  date: { label: 'Date', fields: instant },
  time: { label: 'Time', fields: instant },
  dateRange: {
    label: 'Date range',
    fields: [
      field('start', 'Start', '2026-03-29', 'date'),
      field('end', 'End', '2026-03-31', 'date'),
    ],
  },
  relative: {
    label: 'Relative time',
    fields: [field('value', 'Offset', '-1'), choice('unit', 'Unit', relativeUnits)],
  },
  duration: { label: 'Duration', fields: [field('seconds', 'Total seconds', '3661')] },
  list: {
    label: 'List',
    fields: [
      field('items', 'Items (one per line)', 'Ada\nOla\nJoe', 'textarea'),
      choice('type', 'List type', listTypes),
    ],
  },
}
export type PresetId = keyof typeof presets
export function sampleFor(id: PresetId): Values {
  return Object.fromEntries(presets[id].fields.map((f) => [f.name, f.initial]))
}

export function supportedLocale(input: string) {
  try {
    const [locale] = Intl.NumberFormat.supportedLocalesOf(input.trim(), { localeMatcher: 'lookup' })
    if (locale) return locale
  } catch {
    // Invalid language tags and unsupported locales share one message.
  }
  throw new Error('Enter a supported locale such as en-US.')
}

function numeric(input?: string) {
  if (!input?.trim() || !Number.isFinite(Number(input))) throw new Error('Enter a valid number.')
  return Number(input)
}
function utc(input?: string) {
  const date = new Date(input?.includes('T') ? input + 'Z' : input + 'T00:00Z')
  if (!Number.isFinite(date.getTime())) throw new Error('Enter a valid date and time.')
  return date
}
function ordered(start: number, end: number) {
  if (start > end) throw new Error('End must be on or after start.')
}
function duration(seconds: number, locale: string) {
  if (seconds < 0 || !Number.isSafeInteger(seconds))
    throw new Error('Enter zero or a positive whole number of seconds.')
  if (typeof Intl.DurationFormat !== 'function')
    throw new Error('This browser does not support duration formatting.')
  return new Intl.DurationFormat(locale, {
    style: 'long',
    secondsDisplay: seconds === 0 ? 'always' : 'auto',
  }).format({
    hours: Math.floor(seconds / 3600),
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  })
}
export function formatSample(kind: PresetId, v: Values, language: string): string {
  const locale = supportedLocale(language)
  const number = (options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(locale, options)
  switch (kind) {
    case 'number':
      return number().format(numeric(v.value))
    case 'currency': {
      const currency = v.currency?.trim().toUpperCase()
      if (!currency || !Intl.supportedValuesOf('currency').includes(currency))
        throw new Error('Enter a supported currency code such as SEK or USD.')
      return number({ style: 'currency', currency }).format(numeric(v.amount))
    }
    case 'percent':
      return number({ style: 'percent', maximumFractionDigits: 3 }).format(numeric(v.percent) / 100)
    case 'unit':
      return number({ style: 'unit', unit: v.unit ?? '', unitDisplay: 'long' }).format(
        numeric(v.value),
      )
    case 'numberRange': {
      const start = numeric(v.start),
        end = numeric(v.end)
      ordered(start, end)
      return number().formatRange(start, end)
    }
    case 'date':
    case 'time':
      return new Intl.DateTimeFormat(locale, {
        timeZone: v.timeZone ?? 'UTC',
        ...(kind === 'date' ? { dateStyle: 'long' } : { timeStyle: 'short' }),
      }).format(utc(v.instant))
    case 'dateRange': {
      const start = utc(v.start),
        end = utc(v.end)
      ordered(+start, +end)
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).formatRange(
        start,
        end,
      )
    }
    case 'relative': {
      const unit = relativeUnits.find((unit) => unit === v.unit)
      if (!unit) throw new Error('Choose a time unit.')
      return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(numeric(v.value), unit)
    }
    case 'duration':
      return duration(numeric(v.seconds), locale)
    case 'list': {
      const items = v.items
        ?.split('\n')
        .map((item) => item.trim())
        .filter(Boolean)
      if (!items?.length) throw new Error('Enter at least one item.')
      const type = listTypes.find((type) => type === v.type)
      if (!type) throw new Error('Choose a list type.')
      return new Intl.ListFormat(locale, { type }).format(items)
    }
  }
}
