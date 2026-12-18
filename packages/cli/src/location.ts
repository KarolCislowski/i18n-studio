export type SourceLocation = {
  path: string
  line: number
  offset: number
  revision: string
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

export type Binding = {
  kind: 'plural' | 'variables'
  message: string
  args: { name: string; expression: string; choices: string[] }[]
  parts: string[]
}

export function isBinding(value: unknown): value is Binding {
  return (
    !!value &&
    typeof value === 'object' &&
    'kind' in value &&
    (value.kind === 'plural' || value.kind === 'variables') &&
    'message' in value &&
    typeof value.message === 'string' &&
    'args' in value &&
    Array.isArray(value.args) &&
    value.args.length > 0 &&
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
