import { missingCategories, insertForm } from './optionRanges.js'
import { pluralSelector } from './previewForms.js'
import { parse, TYPE } from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'

type Forms = {
  argument: string
  forms: { selector: string; value: string }[]
  missing: string[]
  remove: (selector: string) => string
  edit: (selector: string, value: string) => string
}
type Result = { selector: string; text: string }
export type PluralMessage = Forms & {
  kind: 'plural' | 'selectordinal'
  preview: (count: number) => Result
}
export type VariantMessage =
  PluralMessage | (Forms & { kind: 'select'; preview: (value: string) => Result })

export function readPlural(source: string, locale: string): PluralMessage | null {
  const model = readVariant(source, locale)
  return model?.kind === 'plural' ? model : null
}

export function validOption(name: string) {
  return /^[\p{L}\p{N}_]+$/u.test(name) && name !== 'other' && name !== '__proto__'
}

export function readVariant(source: string, locale: string): VariantMessage | null {
  try {
    const ast = parse(source, { captureLocation: true })
    const [variant] = ast
    if (
      ast.length !== 1 ||
      !variant ||
      (variant.type !== TYPE.select && variant.type !== TYPE.plural)
    )
      return null
    if (variant.type === TYPE.plural && variant.offset !== 0) return null
    const { options, value: argument } = variant
    const fallback = options.other?.location
    if (!fallback) return null
    const forms = []
    for (const [selector, branch] of Object.entries(options)) {
      if (
        !branch.location ||
        branch.value.some(
          (part) =>
            part.type !== TYPE.literal &&
            part.type !== TYPE.pound &&
            !(
              variant.type === TYPE.plural &&
              variant.pluralType === 'cardinal' &&
              argument === 'count' &&
              part.type === TYPE.argument &&
              part.value === 'formattedCount'
            ),
        )
      )
        return null
      const { start, end } = branch.location
      forms.push({ selector, value: source.slice(start.offset + 1, end.offset - 1) })
    }
    const rules =
      variant.type === TYPE.plural
        ? new Intl.PluralRules(locale, { type: variant.pluralType })
        : null
    const missing: string[] = rules ? missingCategories(rules, options) : []
    const formatter = new IntlMessageFormat(ast, locale)
    const format = (value: string | number) =>
      String(
        formatter.format({
          ...(typeof value === 'number' && argument === 'count' && source.includes('formattedCount')
            ? { formattedCount: new Intl.NumberFormat(locale).format(value) }
            : {}),
          [argument]: value,
        }),
      )
    const model: Forms = {
      argument,
      forms,
      missing,
      remove(selector) {
        const range = options[selector]?.location
        if (!range || selector === 'other') throw new Error('Cannot remove this form.')
        return (
          source.slice(0, source.lastIndexOf(selector, range.start.offset)) +
          source.slice(range.end.offset).trimStart()
        )
      },
      edit(selector, value) {
        const range = options[selector]?.location
        if (range)
          return (
            source.slice(0, range.start.offset + 1) + value + source.slice(range.end.offset - 1)
          )
        const allowed = rules
          ? missing.some((name) => name === selector) || /^=(0|[1-9]\d*)$/.test(selector)
          : validOption(selector)
        if (!allowed) throw new Error('Unsupported selector.')
        const index = source.lastIndexOf('other', fallback.start.offset)
        return insertForm(source, index, selector, value)
      },
    }
    if (!rules)
      return {
        ...model,
        kind: 'select',
        preview(value) {
          const selector = Object.hasOwn(options, value) ? value : 'other'
          return { selector, text: format(selector) }
        },
      }
    return {
      ...model,
      kind: rules.resolvedOptions().type === 'ordinal' ? 'selectordinal' : 'plural',
      preview(count: number) {
        const selector = pluralSelector(options, rules, count)
        return { selector, text: format(count) }
      },
    }
  } catch {
    // Keep invalid drafts and unsupported locales available in the source editor.
    return null
  }
}
