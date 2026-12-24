const overrides = ['__i18nMarket', '__i18nLanguage', '__i18nStudio', '__i18nRegion', '__i18nSample']

export function previewRoute(path: unknown, origin: string): string | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null
  return localRoute(path, origin)
}

export function addressRoute(input: string, origin: string): string | null {
  const address = input.trim()
  if (address.includes('\\') || /[\r\n\t]/.test(address)) return null
  if (address.startsWith('/')) return previewRoute(address, origin)
  if (!/^https?:\/\/[^/]/i.test(address)) return null
  return localRoute(address, origin)
}

function localRoute(path: string, origin: string): string | null {
  try {
    const url = new URL(path, origin)
    if (url.origin !== origin || url.username || url.password || url.pathname.startsWith('//'))
      return null
    // Keep application parameters in their original order and encoding.
    const query = url.search
      .slice(1)
      .split('&')
      .filter((pair) => {
        const name = new URLSearchParams(pair).keys().next().value
        return !name || !overrides.includes(name)
      })
      .join('&')
    return url.pathname + (query ? '?' + query : '') + url.hash
  } catch {
    return null
  }
}
