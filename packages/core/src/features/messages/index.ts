import { parse, TYPE } from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'

export type PluralMessage = {
  argument: string
  forms: { selector: string; value: string }[]
  missing: string[]
  remove: (selector: string) => string
  edit: (selector: string, value: string) => string
  preview: (count: number) => { selector: string; text: string }
}

export function readPlural(source: string, locale: string): PluralMessage | null {
  try {
    const ast = parse(source, { captureLocation: true })
    const [plural] = ast
    if (
      ast.length !== 1 ||
      plural?.type !== TYPE.plural ||
      plural.pluralType !== 'cardinal' ||
      plural.offset !== 0
    )
      return null
    const { options, value: argument } = plural
    const fallback = options.other?.location
    if (!fallback) return null
    const forms = []
    for (const [selector, branch] of Object.entries(options)) {
      if (
        !branch.location ||
        branch.value.some((part) => part.type !== TYPE.literal && part.type !== TYPE.pound)
      )
        return null
      const { start, end } = branch.location
      forms.push({ selector, value: source.slice(start.offset + 1, end.offset - 1) })
    }
    const rules = new Intl.PluralRules(locale)
    const missing = rules
      .resolvedOptions()
      .pluralCategories.filter((key) => !Object.hasOwn(options, key))
      .sort()
    const formatter = new IntlMessageFormat(ast, locale)
    return {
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
        if (!missing.some((name) => name === selector) && !/^=(0|[1-9]\d*)$/.test(selector))
          throw new Error('Unsupported plural selector.')
        const index = source.lastIndexOf('other', fallback.start.offset)
        return source.slice(0, index) + selector + ' {' + value + '} ' + source.slice(index)
      },
      preview(count) {
        const exact = '=' + count
        const category = rules.select(count)
        const selector = Object.hasOwn(options, exact)
          ? exact
          : Object.hasOwn(options, category)
            ? category
            : 'other'
        return { selector, text: String(formatter.format({ [argument]: count })) }
      },
    }
  } catch {
    // Keep invalid drafts and unsupported locales available in the source editor.
    return null
  }
}
