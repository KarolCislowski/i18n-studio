import { parse, TYPE } from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'

export type Variable = { name: string; type: 'text' | 'number' }
export type Samples = Record<string, string>
export type Interpolation = {
  variables: Variable[]
  matches: (expected: Variable[]) => boolean
  preview: (locale: string, samples: Samples) => string | null
}

export function readInterpolation(source: string): Interpolation | null {
  try {
    const ast = parse(source)
    const types = new Map<string, Variable['type']>()
    for (const part of ast) {
      if (part.type === TYPE.literal) continue
      if (part.type !== TYPE.argument && (part.type !== TYPE.number || part.style)) return null
      const type = part.type === TYPE.argument ? 'text' : 'number'
      if (types.has(part.value) && types.get(part.value) !== type) return null
      types.set(part.value, type)
    }
    const variables = Array.from(types, ([name, type]) => ({ name, type }))
    return {
      variables,
      matches: (expected) =>
        expected.length === types.size &&
        expected.every(({ name, type }) => types.get(name) === type),
      preview(locale, samples) {
        const values = new Map<string, string | number>()
        for (const { name, type } of variables) {
          const raw = Object.hasOwn(samples, name) ? samples[name] : undefined
          if (!raw?.trim()) return null
          if (type === 'number' && !Number.isFinite(Number(raw))) return null
          values.set(name, type === 'number' ? Number(raw) : raw)
        }
        try {
          return String(new IntlMessageFormat(ast, locale).format(Object.fromEntries(values)))
        } catch {
          return null
        }
      },
    }
  } catch {
    return null
  }
}
