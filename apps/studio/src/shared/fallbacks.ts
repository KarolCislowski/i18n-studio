// Included in generated request modules so production does not depend on Studio.
type Fallbacks = Readonly<Record<string, string>>
type Messages = { [key: string]: string | Messages }

export function fallbackChain(locale: string, links: Fallbacks) {
  const path: string[] = []
  let current = locale
  while (current) {
    if (path.includes(current)) throw Error('Fallback cycle: ' + [...path, current].join(' → '))
    path.push(current)
    if (!Object.hasOwn(links, current)) break
    current = links[current]!
  }
  return path
}

function mergeMessages(primary: Messages, secondary: Messages): Messages {
  const entries = Object.entries(primary).map(([key, value]) => {
    const other = Object.hasOwn(secondary, key) ? secondary[key] : undefined
    if (typeof value === 'string')
      return [key, !value.trim() && typeof other === 'string' && other.trim() ? other : value]
    return [key, other && typeof other === 'object' ? mergeMessages(value, other) : value]
  })
  return { ...secondary, ...Object.fromEntries(entries) }
}

export async function fallbackMessages(
  locale: string,
  links: Fallbacks,
  load: (code: string) => Promise<Messages>,
) {
  const catalogs = await Promise.all(fallbackChain(locale, links).map(load))
  return catalogs.reduceRight((secondary, primary) => mergeMessages(primary, secondary))
}

export function messageOrigin(locale: string, links: Fallbacks, values: Record<string, string>) {
  return fallbackChain(locale, links).find(
    (code) => Object.hasOwn(values, code) && values[code]?.trim(),
  )
}
