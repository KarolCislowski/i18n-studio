export type Term = { avoid: string; preferred: string }
export const statuses = ['Unreviewed', 'Needs review', 'Approved'] as const
export type Status = (typeof statuses)[number]
export type MessageContext = {
  description: string
  usage: string
  tone: string
  limit: number | null
}
export type Metadata = MessageContext & { review: Status; terms: Term[] }

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
export function isStatus(value: unknown): value is Status {
  return statuses.some((status) => status === value)
}
export function isContext(value: unknown): value is MessageContext {
  return (
    record(value) &&
    typeof value.description === 'string' &&
    value.description.length <= 2000 &&
    typeof value.usage === 'string' &&
    value.usage.length <= 1000 &&
    typeof value.tone === 'string' &&
    value.tone.length <= 100 &&
    (value.limit === null ||
      (typeof value.limit === 'number' && Number.isSafeInteger(value.limit) && value.limit > 0))
  )
}
export function isGlossary(value: unknown): value is Term[] {
  return (
    Array.isArray(value) &&
    value.every(
      (term) =>
        record(term) &&
        typeof term.avoid === 'string' &&
        term.avoid.trim() &&
        typeof term.preferred === 'string' &&
        term.preferred.trim() &&
        term.avoid.trim() !== term.preferred.trim(),
    )
  )
}
export function isMetadata(value: unknown): value is Metadata {
  return record(value) && isStatus(value.review) && isGlossary(value.terms) && isContext(value)
}

export type SourceChange = {
  locale: string
  previousLocale?: string
  before: string | null
  after: string | null
}
export function isSourceChange(value: unknown): value is SourceChange {
  return (
    record(value) &&
    typeof value.locale === 'string' &&
    (value.previousLocale === undefined || typeof value.previousLocale === 'string') &&
    (value.before === null || typeof value.before === 'string') &&
    (value.after === null || typeof value.after === 'string')
  )
}
