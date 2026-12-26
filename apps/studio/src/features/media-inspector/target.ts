import { record } from '../../shared/metadata'
import { validSource } from '../media'

type Part = { label: string; key: string } | { label: string; text: string }
type Resource = { label: string; source: string }
export type MediaTarget = {
  type: 'image' | 'audio' | 'video'
  locale: string
  source: string
  background: boolean
  market: string
  parts: Part[]
  resources: Resource[]
}
function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 4096
}
function part(value: unknown): value is Part {
  return record(value) && text(value.label) && ('key' in value ? text(value.key) : text(value.text))
}
function resource(value: unknown): value is Resource {
  return (
    record(value) && text(value.label) && validSource(value.source) && value.source.length <= 4096
  )
}
export function readTarget(
  data: unknown,
  locales: string[],
  market: string,
): MediaTarget | undefined {
  if (
    !record(data) ||
    data.type !== 'i18n:media' ||
    !text(data.locale) ||
    !locales.includes(data.locale) ||
    (data.kind !== 'image' && data.kind !== 'audio' && data.kind !== 'video') ||
    typeof data.source !== 'string' ||
    data.source.length > 4096
  )
    return
  return {
    type: data.kind,
    locale: data.locale,
    market,
    background: data.background === true,
    source: validSource(data.source) ? data.source : '',
    parts: Array.isArray(data.parts) ? data.parts.slice(0, 24).filter(part) : [],
    resources: Array.isArray(data.resources) ? data.resources.slice(0, 12).filter(resource) : [],
  }
}
