export const previewCookie = 'i18n-studio-playground-locale'

function isLocale(value: unknown) {
  return value === 'pl' || value === 'sv'
}

export function resolvePreview(value: unknown, enabled: boolean): 'pl' | 'sv' | 'profile' {
  return enabled && isLocale(value) ? value : 'profile'
}

export type PreviewMode = ReturnType<typeof resolvePreview>

export function isPreviewRequest(
  data: unknown,
): data is { type: 'i18n:preview'; mode: PreviewMode } {
  return (
    typeof data === 'object' &&
    data !== null &&
    'type' in data &&
    data.type === 'i18n:preview' &&
    'mode' in data &&
    (data.mode === 'profile' || isLocale(data.mode))
  )
}
