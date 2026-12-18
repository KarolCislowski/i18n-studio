export type SourceLocation = {
  path: string
  line: number
  offset: number
  revision: string
  occurrence?: string
}
export type Candidate = { text: string; location?: SourceLocation; rendered?: true }

export function isOccurrence(input: unknown): input is string {
  return typeof input === 'string' && /^[a-f0-9]{64}$/.test(input)
}

export function isLocation(input: unknown): input is SourceLocation {
  return (
    !!input &&
    typeof input === 'object' &&
    'path' in input &&
    typeof input.path === 'string' &&
    'line' in input &&
    Number.isSafeInteger(input.line) &&
    'offset' in input &&
    Number.isSafeInteger(input.offset) &&
    (!('occurrence' in input) || isOccurrence(input.occurrence)) &&
    'revision' in input &&
    typeof input.revision === 'string' &&
    /^[a-f0-9]{64}$/.test(input.revision)
  )
}
export function isCandidate(input: unknown): input is Candidate {
  return (
    !!input &&
    typeof input === 'object' &&
    'text' in input &&
    typeof input.text === 'string' &&
    !!input.text.trim() &&
    (!('rendered' in input) || (input.rendered === true && !('location' in input))) &&
    (!('location' in input) || isLocation(input.location))
  )
}
