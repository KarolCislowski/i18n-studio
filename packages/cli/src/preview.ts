export const previewCookie = 'i18n-studio-locale'

function isLocale<L extends string>(value: unknown, locales: readonly L[]): value is L {
  return locales.some((locale) => locale === value)
}

export function resolvePreview<L extends string>(
  value: unknown,
  enabled: boolean,
  locales: readonly L[],
  frameLocale?: unknown,
): L | 'profile' {
  const requested = frameLocale === undefined ? value : frameLocale
  return enabled && isLocale(requested, locales) ? requested : 'profile'
}

export type PreviewMode = ReturnType<typeof resolvePreview>

export function isPreviewRequest(
  data: unknown,
  locales: readonly string[],
): data is { type: 'i18n:preview'; mode: PreviewMode } {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    data.type === 'i18n:preview' &&
    'mode' in data &&
    (data.mode === 'profile' || isLocale(data.mode, locales))
  )
}

export type SampleRequest = {
  type: 'i18n:sample'
  locale: string
  key: string
  text: string | null
}

export function isSampleRequest(data: unknown, locale: string): data is SampleRequest {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    data.type === 'i18n:sample' &&
    'locale' in data &&
    data.locale === locale &&
    'key' in data &&
    typeof data.key === 'string' &&
    data.key.length > 0 &&
    'text' in data &&
    (data.text === null || typeof data.text === 'string')
  )
}
