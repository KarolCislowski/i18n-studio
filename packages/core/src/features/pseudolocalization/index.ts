import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'

const alphabet = 'åɓçďéƒğħïĵķļɱñøþɋŕšţüṽŵẋÿž'
function accent(letter: string) {
  const replacement = alphabet[letter.toLowerCase().charCodeAt(0) - 97] ?? letter
  return letter === letter.toUpperCase() ? replacement.toUpperCase() : replacement
}

function transform(source: string, mode: 'accent' | 'expand') {
  const ranges: { start: number; end: number }[] = []
  const chunks: string[] = []
  let last = 0
  function visit(parts: MessageFormatElement[]) {
    for (const part of parts) {
      if (part.type === TYPE.tag) visit(part.children)
      if (part.type === TYPE.select || part.type === TYPE.plural) {
        for (const branch of Object.values(part.options)) visit(branch.value)
      }
      if (part.type === TYPE.literal && part.location) {
        const { start, end } = part.location
        ranges.push({ start: start.offset, end: end.offset })
      }
    }
  }
  try {
    visit(parse(source, { captureLocation: true }))
  } catch {
    return source
  }
  // Numeric select keys can enumerate in a different order than their source ranges.
  for (const { start, end } of ranges.sort((a, b) => a.start - b.start)) {
    const raw = source.slice(start, end)
    chunks.push(
      source.slice(last, start),
      mode === 'accent'
        ? raw.replace(/[a-z]/gi, accent)
        : raw.replace(/\p{L}+/gu, (word) => word + '~'.repeat(Math.ceil(word.length / 2))),
    )
    last = end
  }
  return chunks.join('') + source.slice(last)
}

function literalKey(path: string) {
  const escaped = path.replaceAll("'", "''")
  const start = escaped.search(/[{}<]/)
  if (start < 0) return escaped
  return escaped.slice(0, start) + "'" + escaped.slice(start) + "'"
}

type Catalog = Record<string, unknown>
function isCatalog(value: unknown): value is Catalog {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

export function pseudoCatalog<T extends Catalog>(
  messages: T,
  catalogs: readonly Catalog[],
  input: unknown,
): T {
  if (input !== 'accent' && input !== 'expand' && input !== 'keys' && input !== 'missing')
    return messages
  const mode = input
  function map(current: Catalog, others: readonly Catalog[], prefix: string): Catalog {
    const keys = new Set(Object.keys(current))
    if (mode === 'missing' || mode === 'keys') {
      for (const catalog of others) for (const key of Object.keys(catalog)) keys.add(key)
    }
    return Object.fromEntries(
      [...keys].map((key) => {
        const path = prefix + key
        const value = Object.hasOwn(current, key) ? current[key] : undefined
        const children = others.map((c) => c[key]).filter(isCatalog)
        if (isCatalog(value) || (value === undefined && children.length))
          return [key, map(isCatalog(value) ? value : {}, children, path + '.')]
        if (mode === 'keys') return [key, literalKey(path)]
        if (mode === 'missing')
          return [
            key,
            typeof value === 'string' && value.trim() ? value : '⟦' + literalKey(path) + '⟧',
          ]
        return [key, typeof value === 'string' ? transform(value, mode) : value]
      }),
    )
  }
  return map(messages, catalogs, '') as T
}
