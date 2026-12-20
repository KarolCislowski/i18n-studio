import { record, type SourceChange, type Status } from '../src/shared/metadata.ts'
export type SourceText = { locale: string; text: string | null }
export type Review = { status: Status; hash: string; source?: SourceText }
export function validSource(value: unknown): value is SourceText {
  return (
    record(value) &&
    typeof value.locale === 'string' &&
    (typeof value.text === 'string' || value.text === null)
  )
}
export function sourceChange(
  previous: SourceText | undefined,
  current: SourceText | undefined,
): SourceChange | undefined {
  if (
    !current ||
    !previous ||
    (previous.locale === current.locale && previous.text === current.text)
  )
    return
  return {
    locale: current.locale,
    before: previous.text,
    after: current.text,
    ...(previous.locale === current.locale ? {} : { previousLocale: previous.locale }),
  }
}
export function reviewed(
  previous: Review | undefined,
  status: Status,
  hash: string,
  current: SourceText | undefined,
): Review {
  const source = status === 'Approved' ? current : (previous?.source ?? current)
  return { status, hash, ...(source ? { source } : {}) }
}
