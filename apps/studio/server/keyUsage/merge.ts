import { nativeTokens } from '../integrations/nativeTokens'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { CatalogError, type CatalogRow } from '@i18n-studio/adapter-json'
import { diagnose } from '@i18n-studio/core'
import { record } from '../../src/shared/metadata'
import { keyContexts } from '../metadata'

export type Side = 'source' | 'target'
export type MergeDecision = { revision: string; choices: Record<string, Side>; context?: Side }

export function compareKeys(
  root: string,
  rows: CatalogRow[],
  key: string,
  target: string,
  native = false,
) {
  const source = rows.find((row) => row.key === key)?.values
  const destination = rows.find((row) => row.key === target)?.values
  if (!source || !destination || key === target)
    throw new CatalogError('Choose two different existing keys.')
  const messages = Object.fromEntries(
    (
      [
        [key, source],
        [target, destination],
      ] as const
    ).flatMap(([name, translations]) =>
      Object.entries(translations).map(([code, text]) => [name + ' (' + code + ')', text]),
    ),
  )
  if (native) {
    const args = Object.values(messages).map(nativeTokens)
    if (args.some((tokens) => !isDeepStrictEqual(tokens, args[0])))
      throw new CatalogError(
        'Check that all i18next interpolation placeholders match before merging.',
      )
  } else {
    const issue = diagnose(messages, Object.keys(messages))[0]
    if (issue)
      throw new CatalogError(
        'Incompatible ICU messages in ' + issue.locale + '. ' + issue.problems.join('. '),
      )
  }
  const conflicts = Object.keys(source).filter(
    (locale) => Object.hasOwn(destination, locale) && source[locale] !== destination[locale],
  )
  const contexts = keyContexts(root, key, target)
  const contextConflict =
    !!contexts.source && !!contexts.target && !isDeepStrictEqual(contexts.source, contexts.target)
  const revision = createHash('sha256')
    .update(JSON.stringify([key, target, source, destination, contexts]))
    .digest('hex')
  return { source, destination, conflicts, contexts, contextConflict, revision }
}

export type Comparison = ReturnType<typeof compareKeys>
export function resolveMerge(comparison: Comparison, input: unknown) {
  const { revision, conflicts, source, destination, contextConflict } = comparison
  if (!record(input) || input.revision !== revision)
    throw new CatalogError('Translations changed. Compare the keys again.')
  const { choices, context } = input
  if (
    !record(choices) ||
    Object.keys(choices).length !== conflicts.length ||
    conflicts.some((code) => choices[code] !== 'target' && choices[code] !== 'source')
  )
    throw new CatalogError('Choose a translation for each conflicting language.')
  if (contextConflict ? context !== 'source' && context !== 'target' : context !== undefined)
    throw new CatalogError('Choose which message context to keep.')
  const values = { ...source, ...destination }
  const fromSource = new Set<string>()
  for (const [code, value] of Object.entries(source)) {
    if (!Object.hasOwn(destination, code) || choices[code] === 'source') {
      values[code] = value
      fromSource.add(code)
    }
  }
  return {
    source,
    destination,
    values,
    fromSource,
    context:
      context === 'source' || !comparison.contexts.target
        ? comparison.contexts.source
        : comparison.contexts.target,
  }
}
