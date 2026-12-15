import { signature, compare, type Signature } from '../messages/signature.js'

export type Diagnostic = {
  locale: string
  reference?: string
  problems: string[]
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
