import type { Reviews } from './refactoring/reviews'
import { richTextIssue } from '@i18n-studio/core'
import { createHmac } from 'node:crypto'
import { CatalogError, RevisionConflict, type jsonCatalogs } from '@i18n-studio/adapter-json'
import { parse } from '@formatjs/icu-messageformat-parser'

function translations(input: unknown): input is Record<string, string> {
  return (
    !!input &&
    typeof input === 'object' &&
    !Array.isArray(input) &&
    Object.values(input).every((value) => typeof value === 'string')
  )
}

export async function createTranslations(
  storage: ReturnType<typeof jsonCatalogs>,
  root: string,
  secret: Buffer,
  body: Record<string, unknown>,
  richTextTags: Record<string, string[]> = {},
  reviews?: Reviews,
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
  for (const [locale, value] of Object.entries(entries)) {
    if (Object.hasOwn(values, locale) && !value.trim())
      throw new CatalogError('Empty translation for ' + locale + '.')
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
  const source = replace
    ? (await import('./source.ts')).prepareSource(root, body.location, key, true)
    : undefined
  const catalogs = storage.prepareMany(key, values, existing)
  const { revision } = catalogs
  const before = source?.before ?? ''
  const after = source?.after ?? ''
  const token = createHmac('sha256', secret)
    .update(
      JSON.stringify([operation, key, values, existing, body.location, revision, before, after]),
    )
    .digest('hex')
  const batch = reviews?.stage(
    token,
    (source ? 'Extract ' : 'Create ') + key,
    source ? [source.file] : [],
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
  const write = () => (source ? source.apply(catalogs.apply) : catalogs.apply())
  if (batch) batch.apply(write)
  else write()
  return { status: 200, data: { key, values: entries } }
}
