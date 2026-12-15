import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'

export type DiffPart = { text: string; changed: boolean }
type Token = { start: number; text: string }

// Split the original source into independent streams so repeated words in
// one ICU branch never match words in another branch.
function streams(source: string, segmenter: Intl.Segmenter, elements: MessageFormatElement[]) {
  const groups = new Map<string, Token[]>()
  function collect(elements: MessageFormatElement[], start: number, end: number, path: string) {
    const tokens: Token[] = []
    groups.set(path, tokens)
    let cursor = start
    function emit(until: number) {
      for (const { index, segment } of segmenter.segment(source.slice(cursor, until))) {
        tokens.push({ start: cursor + index, text: segment })
      }
      cursor = until
    }
    const occurrences = new Map<string, number>()
    function visit(nodes: MessageFormatElement[]) {
      for (const node of nodes) {
        if (node.type === TYPE.tag) visit(node.children)
        if (node.type !== TYPE.plural && node.type !== TYPE.select) continue
        const argument = JSON.stringify([
          node.value,
          node.type === TYPE.select ? 'select' : node.pluralType,
        ])
        const occurrence = occurrences.get(argument) ?? 0
        occurrences.set(argument, occurrence + 1)
        const id = argument + '/' + occurrence
        const options = Object.entries(node.options)
          .map(([name, option]) => {
            if (!option.location) throw new Error('Missing option location.')
            const { start, end } = option.location
            return {
              name,
              start: source.lastIndexOf(name, start.offset),
              end: end.offset,
              children: option.value,
            }
          })
          .sort((a, b) => a.start - b.start)
        const first = options[0]
        if (!first) continue
        emit(first.start)
        for (const option of options) {
          collect(option.children, option.start, option.end, path + '/' + id + '/' + option.name)
          cursor = option.end
        }
      }
    }
    visit(elements)
    emit(end)
  }
  collect(elements, 0, source.length, '')
  return groups
}

// Trim shared ends first. Bound the longest common subsequence table for
// large pastes and highlight the remaining middle as one replacement.
function compare(left: Token[], right: Token[], removed: Token[], added: Token[]) {
  let start = 0
  let m = left.length
  let n = right.length
  while (start < m && start < n && left[start]?.text === right[start]?.text) start++
  while (m > start && n > start && left[m - 1]?.text === right[n - 1]?.text) {
    m--
    n--
  }
  const a = left.slice(start, m),
    b = right.slice(start, n)
  if (!a.length || !b.length || a.length * b.length > 250_000) {
    for (const token of a) removed.push(token)
    for (const token of b) added.push(token)
    return
  }
  const width = b.length + 1
  const lengths = new Uint32Array((a.length + 1) * width)
  const score = (i: number, j: number) => lengths[i * width + j] ?? 0
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i * width + j] =
        a[i]?.text === b[j]?.text
          ? 1 + score(i + 1, j + 1)
          : Math.max(score(i + 1, j), score(i, j + 1))
    }
  }
  let i = 0,
    j = 0
  while (i < a.length || j < b.length) {
    const old = a[i],
      next = b[j]
    if (old && next && old.text === next.text) {
      i++
      j++
    } else if (old && (!next || score(i + 1, j) >= score(i, j + 1))) {
      removed.push(old)
      i++
    } else if (next) {
      added.push(next)
      j++
    }
  }
}

function parts(source: string, changes: Token[]): DiffPart[] {
  const result: DiffPart[] = []
  let cursor = 0
  for (const { start, text } of changes.sort((a, b) => a.start - b.start)) {
    const previous = result.at(-1)
    if (start === cursor && previous?.changed) previous.text += text
    else {
      if (start > cursor) result.push({ text: source.slice(cursor, start), changed: false })
      result.push({ text, changed: true })
    }
    cursor = start + text.length
  }
  if (cursor < source.length) result.push({ text: source.slice(cursor), changed: false })
  return result
}

function parsePair(
  before: string,
  after: string,
): [MessageFormatElement[], MessageFormatElement[]] {
  try {
    return [parse(before, { captureLocation: true }), parse(after, { captureLocation: true })]
  } catch {
    return [[], []]
  }
}

export function diffMessage(before: string, after: string, locale: string) {
  if (before === after) {
    const same = parts(before, [])
    return { before: same, after: same }
  }
  let segmenter: Intl.Segmenter
  try {
    segmenter = new Intl.Segmenter(locale, { granularity: 'word' })
  } catch {
    segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })
  }
  const [original, updated] = parsePair(before, after)
  const left = streams(before, segmenter, original)
  const right = streams(after, segmenter, updated)
  const removed: Token[] = [],
    added: Token[] = []
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    compare(left.get(key) ?? [], right.get(key) ?? [], removed, added)
  }
  return { before: parts(before, removed), after: parts(after, added) }
}
