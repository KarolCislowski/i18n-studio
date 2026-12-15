const overrides = ['__i18nLanguage', '__i18nStudio', '__i18nRegion']

export function previewRoute(path: unknown, origin: string): string | null {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return null
  try {
    const url = new URL(path, origin)
    if (url.origin !== origin || url.pathname.startsWith('//')) return null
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
