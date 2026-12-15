import type { SelectElement, PluralElement } from '@formatjs/icu-messageformat-parser'

// The parser locates the braces. Recover the selector and keep source order,
// including numeric select keys that object enumeration would reorder.
export function optionRanges(source: string, node: SelectElement | PluralElement) {
  return Object.entries(node.options)
    .map(([name, option]) => {
      if (!option.location) throw new Error('Missing option location.')
      const { start, end } = option.location
      return {
        name,
        start: source.lastIndexOf(name, start.offset),
        open: start.offset,
        end: end.offset,
        children: option.value,
      }
    })
    .sort((a, b) => a.start - b.start)
}

export function missingCategories(rules: Intl.PluralRules, options: object) {
  return rules
    .resolvedOptions()
    .pluralCategories.filter((key) => !Object.hasOwn(options, key))
    .sort()
}

export function insertForm(source: string, index: number, selector: string, value: string) {
  return source.slice(0, index) + selector + ' {' + value + '} ' + source.slice(index)
}
