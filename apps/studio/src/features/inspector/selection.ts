export type Selection = {
  type: 'i18n:select'
  key: string
  locale: string
  values: Record<string, string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSelection(value: unknown): value is Selection {
  return (
    isRecord(value) &&
    value.type === 'i18n:select' &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    typeof value.locale === 'string' &&
    isRecord(value.values) &&
    Object.hasOwn(value.values, value.locale) &&
    Object.values(value.values).every((message) => typeof message === 'string')
  )
}
