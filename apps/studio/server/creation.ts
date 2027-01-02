import { nativeCreator } from './nativeCreator'
import type { Reviews } from './refactoring/reviews'
import { readInterpolation, readVariant, richTextIssue } from '@i18n-studio/core'
import { createHmac } from 'node:crypto'
import { CatalogError, RevisionConflict, type jsonCatalogs } from '@i18n-studio/adapter-json'
import { parse, TYPE } from '@formatjs/icu-messageformat-parser'

function translations(input: unknown): input is Record<string, string> {
  return (
    !!input &&
    typeof input === 'object' &&
    !Array.isArray(input) &&
    Object.values(input).every((value) => typeof value === 'string')
  )
}

function countStatus(value: string, keep: boolean) {
  const [plural] = parse(value)
  if (plural?.type !== TYPE.plural) return 'invalid'
  const tokens = Object.values(plural.options).flatMap((option) => option.value)
  const formatted = tokens.some(
    (part) => part.type === TYPE.argument && part.value === 'formattedCount',
  )
  if (keep && tokens.some((part) => part.type === TYPE.pound)) return 'invalid'
  if (keep && !formatted) return 'missing'
  return keep === formatted ? 'valid' : 'invalid'
}

export async function createTranslations(
  storage: ReturnType<typeof jsonCatalogs>,
  root: string,
  secret: Buffer,
  body: Record<string, unknown>,
  richTextTags: Record<string, string[]> = {},
  reviews?: Reviews,
  features: Record<string, string> = {},
) {
  const { key, values, existing, operation } = body
  const replace = operation === 'extract'
  if (
    typeof key !== 'string' ||
    !translations(values) ||
    !translations(existing) ||
    (!replace && Object.keys(existing).length)
  ) {
    throw new CatalogError('Invalid translations.')
  }
  const entries = { ...existing, ...values }
  if (!Object.keys(entries).length) throw new CatalogError('Enter at least one translation.')
  const { bindings } = body
  if (bindings !== undefined && (!replace || !translations(bindings)))
    throw new CatalogError('Invalid source arguments.')
  const native = nativeCreator(root, key, Object.keys(entries), features)
  if (native && (bindings || Object.values(entries).some((value) => /[{}]|\$t\(/.test(value))))
    throw new CatalogError('Use plain text without arguments for react-i18next.')
  const source = replace
    ? (await import('./source.ts')).prepareSource(root, body.location, key, true, bindings, native)
    : undefined
  const binding = source?.binding
  const keepFormatter = !!binding?.origin?.formatter && bindings?.$format === 'keep'
  const missingCounts: string[] = []
  for (const [locale, value] of Object.entries(entries)) {
    if (Object.hasOwn(values, locale) && !value.trim())
      throw new CatalogError('Empty translation for ' + locale + '.')
    if (native) continue
    if (binding && binding.kind !== 'plain') {
      const variant = readVariant(value, locale)
      if (binding.kind === 'plural') {
        if (
          variant?.kind !== 'plural' ||
          variant.argument !== 'count' ||
          !variant.forms.every((form) => form.value.trim())
        )
          throw new CatalogError('Check the source arguments for ' + locale + '.')
        const status = countStatus(value, keepFormatter)
        if (status === 'missing') missingCounts.push(locale)
        if (status === 'invalid')
          throw new CatalogError('Check the source arguments for ' + locale + '.')
      } else if (
        !readInterpolation(value)?.matches(readInterpolation(binding.message)?.variables ?? [])
      ) {
        throw new CatalogError('Check the source arguments for ' + locale + '.')
      }
    } else
      try {
        if (parse(value).some((node) => replace && node.type !== 0)) throw new Error()
      } catch {
        throw new CatalogError(
          replace
            ? 'Use a plain ICU message without arguments for ' + locale + '.'
            : 'Invalid ICU message for ' + locale + '.',
        )
      }
    const tags = richTextTags[key]
    if (Array.isArray(tags)) {
      const issue = richTextIssue(value, value, tags)
      if (issue) throw new CatalogError(issue)
    }
  }
  if (missingCounts.length)
    throw new CatalogError(
      'Use Insert number (#) in at least one plural form per language. The formatted count is missing in ' +
        missingCounts.join(', ') +
        '.',
    )
  const catalogs = storage.prepareMany(key, values, existing)
  const { revision } = catalogs
  const before = source?.before ?? ''
  const after = source?.after ?? ''
  const token = createHmac('sha256', secret)
    .update(
      JSON.stringify([
        operation,
        key,
        values,
        existing,
        body.location,
        bindings,
        revision,
        before,
        after,
        native,
        source?.metadata,
      ]),
    )
    .digest('hex')
  const batch = reviews?.stage(
    token,
    (source ? 'Extract ' : 'Create ') + key,
    source?.files ?? [],
    catalogs.files,
  )
  if (!('token' in body))
    return {
      status: 200,
      data: {
        before,
        after,
        revision,
        token,
        ...(source?.addsTranslator ? { addsTranslator: true } : {}),
      },
    }
  if (body.revision !== revision) throw new RevisionConflict()
  if (body.token !== token)
    return { status: 403, data: { error: 'Invalid change preview. Review the changes again.' } }
  const write = () => catalogs.apply(source?.apply)
  if (batch) batch.apply(write)
  else write()
  return { status: 200, data: { key, values: entries } }
}
