import { signature, compare, type Signature } from '../messages/signature.js'

type Values = Record<string, string>
type Row = { key: string; values: Values }
type Match = Row & { score: number; locale: string }
type Text = { source: string; literal: string }

const minimumSimilarity = 0.65

function normalize(text: string, locale: string) {
  return text.normalize('NFC').toLocaleLowerCase(locale).trim().replace(/\s+/gu, ' ')
}

function analyze(values: Values) {
  let reference: Signature | undefined
  const messages = new Map<string, Text>()
  try {
    for (const [locale, source] of Object.entries(values)) {
      if (!source.trim()) continue
      const message = signature(source)
      if (reference && compare(reference, message).length) return
      reference ??= message
      const literal = normalize(message.literals.join(' '), locale)
      if (literal) messages.set(locale, { source: normalize(source, locale), literal })
    }
  } catch {
    // Incomplete ICU drafts and invalid catalog entries cannot be compared safely.
    return
  }
  if (reference && messages.size) return { reference, messages }
}

function pairs(text: string) {
  const counts = new Map<string, number>()
  let previous = ''
  let size = 0
  for (const char of text) {
    if (previous) {
      const pair = previous + char
      counts.set(pair, (counts.get(pair) ?? 0) + 1)
      size++
    }
    previous = char
  }
  return { counts, size }
}

// Sørensen–Dice coefficient over literal character pairs. ICU syntax does not increase similarity.
function scorer(query: Text) {
  const left = pairs(query.literal)
  return (saved: Text) => {
    if (query.source === saved.source) return 1
    if (left.size < 3) return 0
    const right = pairs(saved.literal)
    if (right.size < 3) return 0
    let overlap = 0
    for (const [pair, count] of right.counts) overlap += Math.min(count, left.counts.get(pair) ?? 0)
    return Math.min(0.99, (2 * overlap) / (left.size + right.size))
  }
}

export function translationMemory(rows: readonly Row[]) {
  const index = rows.flatMap((row) => {
    const analyzed = analyze(row.values)
    return analyzed ? [{ row, ...analyzed }] : []
  })
  return (drafts: Values, exclude?: string, eligible?: (row: Row) => boolean): Match[] => {
    const query = analyze(drafts)
    if (!query) return []
    const scores = Array.from(query.messages, ([locale, text]) => ({
      locale,
      scoreFor: scorer(text),
    }))
    const matches: Match[] = []
    for (const { row, reference, messages } of index) {
      if (row.key === exclude) continue
      let best: Match | undefined
      for (const { locale, scoreFor } of scores) {
        const saved = messages.get(locale)
        if (!saved) continue
        const score = scoreFor(saved)
        if (score >= minimumSimilarity && score > (best?.score ?? 0))
          best = { ...row, locale, score }
      }
      if (best && !compare(query.reference, reference).length && (!eligible || eligible(row)))
        matches.push(best)
    }
    return matches.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key)).slice(0, 3)
  }
}
