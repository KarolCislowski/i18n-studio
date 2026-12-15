import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import { compare, signature } from './signature.js'
import type { Variable } from './interpolation.js'

export type RichPart =
  | { kind: 'text'; value: string; raw?: string }
  | { kind: 'variable'; variable: Variable; raw: string }
  | { kind: 'tag'; name: string; children: RichPart[]; open: string; close: string }

export function readRichText(source: string, tags: readonly string[]): RichPart[] | null {
  function read(elements: MessageFormatElement[]): RichPart[] {
    return elements.map((part) => {
      if (!part.location) throw new Error('Missing source range.')
      const { start, end } = part.location
      const raw = source.slice(start.offset, end.offset)
      if (part.type === TYPE.literal) return { kind: 'text', value: part.value, raw }
      if (part.type === TYPE.argument || (part.type === TYPE.number && !part.style)) {
        return {
          kind: 'variable',
          variable: { name: part.value, type: part.type === TYPE.argument ? 'text' : 'number' },
          raw,
        }
      }
      if (part.type === TYPE.tag && tags.includes(part.value)) {
        const children = read(part.children)
        if (!children.length) children.push({ kind: 'text', value: '' })
        return {
          kind: 'tag',
          name: part.value,
          children,
          open: raw.slice(0, raw.indexOf('>') + 1),
          close: raw.slice(raw.lastIndexOf('</')),
        }
      }
      throw new Error('Unsupported rich text element.')
    })
  }
  try {
    const parts = read(parse(source, { captureLocation: true }))
    return parts.some((part) => part.kind === 'tag') ? parts : null
  } catch {
    return null
  }
}

function escapeLiteral(value: string) {
  const escaped = value.replaceAll("'", "''")
  const start = escaped.search(/[{}<]/)
  return start < 0 ? escaped : escaped.slice(0, start) + "'" + escaped.slice(start) + "'"
}

export function serializeRichText(parts: readonly RichPart[]): string {
  // Adjacent ICU quotes would be read as a literal apostrophe.
  const merged: RichPart[] = []
  for (const part of parts) {
    const previous = merged.at(-1)
    if (part.kind === 'text' && previous?.kind === 'text') {
      merged[merged.length - 1] = { kind: 'text', value: previous.value + part.value }
    } else merged.push(part)
  }
  return merged
    .map((part) => {
      if (part.kind === 'tag') return part.open + serializeRichText(part.children) + part.close
      if (part.kind === 'variable') return part.raw
      return part.raw ?? escapeLiteral(part.value)
    })
    .join('')
}

export function richTextIssue(
  source: string,
  original: string,
  tags: readonly string[],
): string | null {
  let actual
  try {
    actual = signature(source)
  } catch {
    return 'Invalid ICU message. Check matching tags and braces.'
  }
  for (const name of actual.tags) if (!tags.includes(name)) return 'Unknown tag: ' + name
  try {
    const expected = signature(original)
    for (const name of expected.tags) if (!tags.includes(name)) expected.tags.delete(name)
    // Allow restoring configured renderers that are absent from this locale.
    for (const name of actual.tags) expected.tags.add(name)
    return compare(expected, actual)[0] ?? null
  } catch {
    // An invalid catalog entry must remain repairable in source mode.
    return null
  }
}
