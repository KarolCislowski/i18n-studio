import {
  parse,
  TYPE,
  type MessageFormatElement,
  type SelectElement,
  type PluralElement,
} from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'
import { optionRanges, insertForm, missingCategories } from './optionRanges.js'
import { pluralSelector } from './previewForms.js'

type Sample = number | string
type FormExample = {
  selector: string
  sample: Sample | null
  text: string | null
  addForm?: () => string
}

// Prefer familiar counts, then look for rarer categories without an unbounded search.
const candidates = [
  1,
  2,
  5,
  3,
  4,
  0,
  1.5,
  ...Array.from({ length: 195 }, (_, i) => i + 6),
  0.1,
  2.5,
  3.5,
  10.1,
  1000000,
]

function samplesFor(node: SelectElement | PluralElement, locale: string, existing?: Sample) {
  const samples = new Map<string, Sample>()
  const options = Object.keys(node.options)
  if (node.type === TYPE.select) {
    if (existing !== undefined)
      samples.set(Object.hasOwn(node.options, existing) ? String(existing) : 'other', existing)
    else for (const key of options) samples.set(key, key)
    return { samples, missing: [] }
  }
  const rules = new Intl.PluralRules(locale, { type: node.pluralType })
  const missing = missingCategories(rules, node.options)
  // Resolve each category separately while formatting against the original fallback.
  const selectors = { ...node.options, ...Object.fromEntries(missing.map((name) => [name, true])) }
  const record = (count: number) => {
    if (!Number.isFinite(count)) return
    const key = pluralSelector(selectors, rules, count, node.offset)
    if (!samples.has(key)) samples.set(key, count)
  }
  if (existing !== undefined) record(Number(existing))
  else {
    for (const key of options) if (key.startsWith('=')) record(Number(key.slice(1)))
    for (const candidate of candidates) {
      if (samples.size === options.length + missing.length) break
      record(candidate + node.offset)
    }
  }
  return { samples, missing }
}

export function formExamples(source: string, locale: string): FormExample[] {
  if (!source.includes('{')) return []
  const rows: FormExample[] = []
  try {
    const ast = parse(source, { captureLocation: true })
    const formatter = new IntlMessageFormat(ast, locale)
    function format(values: Map<string, Sample>) {
      try {
        const text = formatter.format(Object.fromEntries(values))
        return typeof text === 'string' ? text : null
      } catch {
        return null
      }
    }
    function visit(
      nodes: MessageFormatElement[],
      path: string[],
      values: Map<string, Sample> | null,
    ) {
      const [node] = nodes
      if (nodes.length !== 1 || !node || (node.type !== TYPE.select && node.type !== TYPE.plural))
        return false
      const { samples, missing } = samplesFor(node, locale, values?.get(node.value))
      const ranges = optionRanges(source, node)
      for (const { name, children } of ranges) {
        const selector = [...path, name]
        const sample = values ? (samples.get(name) ?? null) : null
        const next = sample === null ? null : new Map(values).set(node.value, sample)
        if (!visit(children, selector, next))
          rows.push({ selector: selector.join(' / '), sample, text: next ? format(next) : null })
      }
      const fallback = ranges.find((range) => range.name === 'other')
      if (fallback)
        for (const category of missing) {
          const sample = values ? (samples.get(category) ?? null) : null
          rows.push({
            selector: [...path, category].join(' / '),
            sample,
            text: sample === null ? null : format(new Map(values).set(node.value, sample)),
            addForm: () =>
              insertForm(
                source,
                fallback.start,
                category,
                source.slice(fallback.open + 1, fallback.end - 1),
              ),
          })
        }
      return true
    }
    visit(ast, [], new Map())
    return rows
  } catch {
    return []
  }
}
