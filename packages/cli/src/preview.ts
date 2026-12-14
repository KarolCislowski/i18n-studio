export const previewCookie = 'i18n-studio-locale'

function isLocale<L extends string>(value: unknown, locales: readonly L[]): value is L {
  return locales.some((locale) => locale === value)
}

export function resolvePreview<L extends string>(
  value: unknown,
  enabled: boolean,
  locales: readonly L[],
): L | 'profile' {
  return enabled && isLocale(value, locales) ? value : 'profile'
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
