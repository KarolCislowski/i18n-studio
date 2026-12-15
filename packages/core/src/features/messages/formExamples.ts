import {
  parse,
  TYPE,
  type MessageFormatElement,
  type SelectElement,
  type PluralElement,
} from '@formatjs/icu-messageformat-parser'
import IntlMessageFormat from 'intl-messageformat'
import { optionRanges } from './optionRanges.js'
import { pluralSelector } from './previewForms.js'

type Sample = number | string
type FormExample = { selector: string; sample: Sample | null; text: string | null }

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
    return samples
  }
  const rules = new Intl.PluralRules(locale, { type: node.pluralType })
  const record = (count: number) => {
    if (!Number.isFinite(count)) return
    const key = pluralSelector(node.options, rules, count, node.offset)
    if (!samples.has(key)) samples.set(key, count)
  }
  if (existing !== undefined) record(Number(existing))
  else {
    for (const key of options) if (key.startsWith('=')) record(Number(key.slice(1)))
    for (const candidate of candidates) {
      if (samples.size === options.length) break
      record(candidate + node.offset)
    }
  }
  return samples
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
      const samples = values ? samplesFor(node, locale, values.get(node.value)) : null
      for (const { name, children } of optionRanges(source, node)) {
        const selector = [...path, name]
        const sample = samples?.get(name) ?? null
        const next = sample === null ? null : new Map(values).set(node.value, sample)
        if (!visit(children, selector, next))
          rows.push({ selector: selector.join(' / '), sample, text: next ? format(next) : null })
      }
      return true
    }
    visit(ast, [], new Map())
    return rows
  } catch {
    return []
  }
}
