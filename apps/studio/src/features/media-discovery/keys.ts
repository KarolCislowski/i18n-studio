export function suggestKeys(sources: string[], registered: string[]) {
  const taken = new Set([...registered, 'media.constructor', 'media.prototype', 'media.__proto__'])
  const result = new Map<string, string>()
  const next = new Map<string, number>()
  for (const source of sources) {
    let name = source.split(/[?#]/, 1)[0]?.split('/').pop() ?? ''
    try {
      name = decodeURIComponent(name)
    } catch {
      /* Normalize malformed escapes like punctuation. */
    }
    const slug = name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\p{L}\p{N}_-]+/gu, '-')
      .slice(0, 128)
    const prefix = 'media.' + (slug || 'asset')
    let suffix = next.get(prefix) ?? 1
    let key = prefix
    while (taken.has(key)) key = prefix + '-' + ++suffix
    next.set(prefix, suffix)
    taken.add(key)
    result.set(source, key)
  }
  return result
}
