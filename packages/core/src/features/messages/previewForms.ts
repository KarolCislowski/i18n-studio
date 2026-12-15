import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'
import type { Samples } from './interpolation.js'

type Control = {
  argument: string
  kind: 'plural' | 'selectordinal' | 'select'
  value: string
  selector: string | null
  options: string[]
}

export function pluralSelector(
  options: object,
  rules: Intl.PluralRules,
  count: number,
  offset = 0,
) {
  const exact = '=' + count
  if (Object.hasOwn(options, exact)) return exact
  const category = rules.select(count - offset)
  return Object.hasOwn(options, category) ? category : 'other'
}

export function previewForms(source: string, locale: string, samples: Samples) {
  const controls: Control[] = []
  const values = new Map<string, string | number>()
  // Only ask for arguments that affect the selected path.
  function visit(nodes: MessageFormatElement[]): boolean {
    for (const node of nodes) {
      if (node.type === TYPE.literal || node.type === TYPE.pound) continue
      if (node.type === TYPE.argument && values.has(node.value)) continue
      if (node.type === TYPE.number && typeof values.get(node.value) === 'number') continue
      if (node.type !== TYPE.select && node.type !== TYPE.plural) return false
      const argument = node.value
      const existing = values.get(argument)
      const raw =
        existing === undefined
          ? Object.hasOwn(samples, argument)
            ? samples[argument]
            : undefined
          : String(existing)
      const options = Object.keys(node.options)
      let selector: string
      if (node.type === TYPE.select) {
        selector = raw !== undefined && Object.hasOwn(node.options, raw) ? raw : 'other'
        if (existing === undefined) {
          controls.push({ argument, kind: 'select', value: selector, selector, options })
          values.set(argument, selector)
        }
      } else {
        const kind = node.pluralType === 'ordinal' ? 'selectordinal' : 'plural'
        const value = raw ?? '1'
        const count = Number(value)
        const valid = value.trim() !== '' && Number.isFinite(count)
        const selected = valid
          ? pluralSelector(
              node.options,
              new Intl.PluralRules(locale, { type: node.pluralType }),
              count,
              node.offset,
            )
          : null
        if (existing === undefined)
          controls.push({ argument, kind, value, selector: selected, options })
        if (!selected) return false
        selector = selected
        if (existing === undefined) values.set(argument, count)
      }
      const branch = node.options[selector]
      if (!branch || !visit(branch.value)) return false
    }
    return true
  }
  try {
    const ast = parse(source)
    const [root] = ast
    if (ast.length !== 1 || !root || (root.type !== TYPE.select && root.type !== TYPE.plural))
      return null
    const text = visit(ast)
      ? String(new IntlMessageFormat(ast, locale).format(Object.fromEntries(values)))
      : null
    return { controls, text }
  } catch {
    return controls.length ? { controls, text: null } : null
  }
}
