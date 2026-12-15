export type Selection = {
  type: 'i18n:select'
  key: string
  locale: string
  parts?: { label: string; key: string }[]
  values: Record<string, string>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isSelection(value: unknown, locales: string[]): value is Selection {
  return (
    isRecord(value) &&
    value.type === 'i18n:select' &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    (value.parts === undefined ||
      (Array.isArray(value.parts) &&
        value.parts.every(
          (part) =>
            isRecord(part) &&
            typeof part.key === 'string' &&
            part.key.length > 0 &&
            typeof part.label === 'string' &&
            part.label.length > 0,
        ) &&
        value.parts.some((part) => part.key === value.key))) &&
    typeof value.locale === 'string' &&
    isRecord(value.values) &&
    locales.includes(value.locale) &&
    Object.keys(value.values).every((code) => locales.includes(code)) &&
    Object.values(value.values).every((message) => typeof message === 'string')
  )
}

export type InspectorSelection = Selection & { editRequest?: { locale: string } }
