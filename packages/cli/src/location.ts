export type SourceLocation = {
  path: string
  line: number
  offset: number
  revision: string
  namespaces?: string[]
  occurrence?: string
  binding?: Binding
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
    (!('namespaces' in input) ||
      (Array.isArray(input.namespaces) &&
        input.namespaces.every((ns) => typeof ns === 'string'))) &&
    (!('binding' in input) || isBinding(input.binding)) &&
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

type LabelOrigin = {
  name: string
  line: number
  uses: number
  branch?: number
  formatter?: string
  unverified?: boolean
}
function isOrigin(origin: unknown) {
  if (!origin || typeof origin !== 'object') return false
  const value = origin as Record<string, unknown>
  return (
    typeof value.name === 'string' &&
    Number.isSafeInteger(value.line) &&
    Number.isSafeInteger(value.uses) &&
    (!('branch' in value) || Number.isSafeInteger(value.branch)) &&
    (!('formatter' in value) || typeof value.formatter === 'string') &&
    (!('unverified' in value) || typeof value.unverified === 'boolean')
  )
}
export type Binding = {
  origin?: LabelOrigin
  kind: 'plural' | 'variables' | 'plain'
  message: string
  args: { name: string; expression: string; choices: string[] }[]
  parts: string[]
}

export function isBinding(value: unknown): value is Binding {
  return (
    !!value &&
    typeof value === 'object' &&
    'kind' in value &&
    (value.kind === 'plural' || value.kind === 'variables' || value.kind === 'plain') &&
    (!('origin' in value) || isOrigin(value.origin)) &&
    'message' in value &&
    typeof value.message === 'string' &&
    'args' in value &&
    Array.isArray(value.args) &&
    (value.kind === 'plain'
      ? value.args.length === 0 && 'origin' in value
      : value.args.length > 0) &&
    value.args.every(
      (arg) =>
        arg &&
        typeof arg.name === 'string' &&
        typeof arg.expression === 'string' &&
        Array.isArray(arg.choices) &&
        arg.choices.every((choice: unknown) => typeof choice === 'string'),
    ) &&
    'parts' in value &&
    Array.isArray(value.parts) &&
    value.parts.every((part) => typeof part === 'string')
  )
}
