import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'

export type Variable = {
  name: string
  type: 'text' | 'number' | 'date' | 'time' | 'currency'
  currency?: string
}
export type Samples = Record<string, string>
export type Interpolation = {
  variables: Variable[]
  matches: (expected: Variable[]) => boolean
  preview: (locale: string, samples: Samples, timeZone?: string) => string | null
}

function variable(part: MessageFormatElement): Variable | null {
  if (part.type === TYPE.argument) return { name: part.value, type: 'text' }
  if (part.type === TYPE.date || part.type === TYPE.time) {
    if (
      part.style &&
      (typeof part.style !== 'string' || !['short', 'medium', 'long', 'full'].includes(part.style))
    )
      return null
    return { name: part.value, type: part.type === TYPE.date ? 'date' : 'time' }
  }
  if (part.type !== TYPE.number) return null
  if (!part.style) return { name: part.value, type: 'number' }
  if (typeof part.style === 'string' || part.style.tokens.length !== 1) return null
  const token = part.style.tokens[0]
  const currency = token?.options[0]
  if (
    token?.stem !== 'currency' ||
    token.options.length !== 1 ||
    !currency ||
    !Intl.supportedValuesOf('currency').includes(currency)
  )
    return null
  return { name: part.value, type: 'currency', currency }
}

export function sampleValues(variables: Variable[], samples: Samples) {
  const values = new Map<string, string | number>()
  for (const { name, type } of variables) {
    const raw = Object.hasOwn(samples, name) ? samples[name] : undefined
    if (!raw?.trim()) return null
    if (type === 'text') values.set(name, raw)
    else if (type === 'date' || type === 'time') {
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)) return null
      const date = new Date(raw + 'Z')
      if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 16) !== raw) return null
      values.set(name, date.getTime())
    } else {
      if (!Number.isFinite(Number(raw))) return null
      values.set(name, Number(raw))
    }
  }
  return Object.fromEntries(values)
}

export function readInterpolation(source: string): Interpolation | null {
  try {
    const ast = parse(source)
    const types = new Map<string, Variable>()
    function matches({ name, type, currency }: Variable) {
      const existing = types.get(name)
      return existing?.type === type && existing.currency === currency
    }
    for (const part of ast) {
      if (part.type === TYPE.literal) continue
      const item = variable(part)
      if (!item || (types.has(item.name) && !matches(item))) return null
      types.set(item.name, item)
    }
    const variables = [...types.values()]
    return {
      variables,
      matches: (expected) => expected.length === types.size && expected.every(matches),
      preview(locale, samples, timeZone = 'UTC') {
        const values = sampleValues(variables, samples)
        if (!values) return null
        try {
          return String(
            new IntlMessageFormat(ast, locale, undefined, {
              formatters: {
                getDateTimeFormat: (locales, options) =>
                  new Intl.DateTimeFormat(locales, { ...options, timeZone }),
                getNumberFormat: (locales, options) =>
                  new Intl.NumberFormat(locales, options as Intl.NumberFormatOptions),
                getPluralRules: (locales, options) => new Intl.PluralRules(locales, options),
              },
            }).format(values),
          )
        } catch {
          return null
        }
      },
    }
  } catch {
    return null
  }
}
