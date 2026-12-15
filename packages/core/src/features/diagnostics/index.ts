import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'

export type Diagnostic = {
  locale: string
  reference?: string
  problems: string[]
}

function signature(source: string) {
  const variables = new Map<string, Set<string>>()
  const tags = new Set<string>()
  const options = new Map<string, Set<string>>()
  function visit(parts: MessageFormatElement[]) {
    for (const part of parts) {
      if (part.type === TYPE.literal || part.type === TYPE.pound) continue
      if (part.type === TYPE.tag) {
        tags.add(part.value)
        visit(part.children)
        continue
      }
      const name = part.value
      const kinds = variables.get(name) ?? new Set<string>()
      switch (part.type) {
        case TYPE.argument:
          kinds.add('text')
          break
        case TYPE.number:
          kinds.add('number')
          break
        case TYPE.date:
          kinds.add('date')
          break
        case TYPE.time:
          kinds.add('time')
          break
        case TYPE.select: {
          kinds.add('select')
          const choices = options.get(name) ?? new Set<string>()
          for (const choice of Object.keys(part.options)) choices.add(choice)
          options.set(name, choices)
          break
        }
        case TYPE.plural:
          kinds.add(part.pluralType === 'ordinal' ? 'ordinal' : 'plural')
          break
      }
      variables.set(name, kinds)
      if (part.type === TYPE.select || part.type === TYPE.plural) {
        for (const branch of Object.values(part.options)) visit(branch.value)
      }
    }
  }
  visit(parse(source))
  return { variables, tags, options }
}

type Signature = ReturnType<typeof signature>
function compare(reference: Signature, actual: Signature) {
  const problems: string[] = []
  function compareSet(label: string, expected: Set<string>, found: Set<string>) {
    for (const value of expected)
      if (!found.has(value)) problems.push('Missing ' + label + ': ' + value)
    for (const value of found)
      if (!expected.has(value)) problems.push('Extra ' + label + ': ' + value)
  }
  for (const [name, types] of reference.variables) {
    const found = actual.variables.get(name)
    if (!found) {
      problems.push('Missing variable: ' + name)
      continue
    }
    const expectedTypes = [...types].sort().join(', ')
    const actualTypes = [...found].sort().join(', ')
    if (expectedTypes !== actualTypes)
      problems.push('Variable ' + name + ': expected ' + expectedTypes + ', found ' + actualTypes)
    const expectedOptions = reference.options.get(name)
    const actualOptions = actual.options.get(name)
    if (expectedOptions && actualOptions)
      compareSet('option for ' + name, expectedOptions, actualOptions)
  }
  for (const name of actual.variables.keys())
    if (!reference.variables.has(name)) problems.push('Extra variable: ' + name)
  compareSet('tag', reference.tags, actual.tags)
  return problems
}

export function diagnose(values: Record<string, string>, locales: readonly string[]): Diagnostic[] {
  const issues: Diagnostic[] = []
  let reference: { locale: string; message: Signature } | undefined
  for (const locale of locales) {
    const value = Object.hasOwn(values, locale) ? values[locale] : undefined
    if (!value?.trim()) {
      issues.push({
        locale,
        problems: [value === undefined ? 'Missing translation' : 'Empty translation'],
      })
      continue
    }
    let message: Signature
    try {
      message = signature(value)
    } catch {
      issues.push({ locale, problems: ['Invalid ICU syntax'] })
      continue
    }
    if (!reference) {
      reference = { locale, message }
      continue
    }
    const problems = compare(reference.message, message)
    if (problems.length) issues.push({ locale, reference: reference.locale, problems })
  }
  return issues
}
