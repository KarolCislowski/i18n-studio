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

export function variantSuggestions(
  sources: string[],
  locales: readonly string[],
  registered: string[],
) {
  const groups = new Map<string, { source: string; locale: string; name: string }[]>()
  const result = new Map<string, { key: string; locale: string }>()
  const taken = new Set(registered)
  const codes = [...locales].sort((a, b) => b.length - a.length)
  for (const source of sources) {
    if (/[?#]/.test(source)) continue
    const remote = source.startsWith('https://')
    const parts = (remote ? new URL(source).pathname : source).slice(1).split('/')
    const file = parts.pop()!
    const dot = file.lastIndexOf('.')
    if (dot <= 0) continue
    let stem = file.slice(0, dot)
    const folders = parts.filter((segment) => codes.includes(segment))
    const suffix = codes.find((code) => ['-', '_', '.'].some((sep) => stem.endsWith(sep + code)))
    if (folders.length + Number(!!suffix) !== 1) continue
    const locale = suffix ?? folders[0]!
    if (suffix) stem = stem.slice(0, -suffix.length - 1)
    else parts.splice(parts.indexOf(locale), 1)
    if (!stem) continue
    const id = JSON.stringify([remote ? new URL(source).origin : '', parts, stem, file.slice(dot)])
    const name = [...parts, stem].map((part) => part.replace(/[^\p{L}\p{N}_-]+/gu, '-')).join('.')
    if (
      !name ||
      name.length > 170 ||
      name
        .split('.')
        .some((segment) => !segment || ['constructor', 'prototype', '__proto__'].includes(segment))
    )
      continue
    const group = groups.get(id) ?? []
    group.push({ source, locale, name: name.includes('.') ? name : 'media.' + name })
    groups.set(id, group)
  }
  for (const rows of groups.values()) {
    if (rows.length < 2 || new Set(rows.map((row) => row.locale)).size !== rows.length) continue
    const base = rows[0]!.name
    let key = base
    for (let i = 2; taken.has(key); i++) key = base + '-' + i
    taken.add(key)
    for (const row of rows) result.set(row.source, { key, locale: row.locale })
  }
  return result
}
