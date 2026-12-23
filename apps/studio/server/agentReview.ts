import { MetadataConflict, translationGuidance } from './metadata'
import { CatalogError, jsonCatalogs } from '@i18n-studio/adapter-json'
import { diagnose, richTextIssue } from '@i18n-studio/core'
import { record } from '../src/shared/metadata'
import { importSession } from './catalogImport'
import type { Reviews } from './refactoring/reviews'

function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,79}$/.test(value)
}
function parse(input: unknown, locales: string[]) {
  if (
    !record(input) ||
    input.version !== 1 ||
    Object.keys(input).length !== 6 ||
    !identifier(input.agent) ||
    !identifier(input.id) ||
    typeof input.sourceLocale !== 'string' ||
    input.sourceLocale !== locales[0] ||
    typeof input.locale !== 'string' ||
    input.locale === input.sourceLocale ||
    !locales.includes(input.locale) ||
    !Array.isArray(input.items) ||
    !input.items.length ||
    input.items.length > 500
  )
    throw new CatalogError(
      'Use a version 1 proposal with a batch ID, agent, configured languages and 1–500 items.',
    )
  const seen = new Set<string>()
  const items = input.items
    .map((row: unknown) => {
      if (
        !record(row) ||
        Object.keys(row).length !== 4 ||
        typeof row.key !== 'string' ||
        !row.key ||
        row.key.length > 512 ||
        seen.has(row.key) ||
        typeof row.source !== 'string' ||
        (row.before !== null && typeof row.before !== 'string') ||
        (row.after !== null && typeof row.after !== 'string')
      )
        throw new CatalogError(
          'Use unique keys with source, before and after values. Keep the template structure.',
        )
      seen.add(row.key)
      return { key: row.key, source: row.source, before: row.before, after: row.after }
    })
    .filter((row) => row.after !== null && row.after !== row.before)
  if (!items.length)
    throw new CatalogError('No proposed translations. Fill in at least one changed after value.')
  return {
    agent: input.agent,
    id: input.id,
    locale: input.locale,
    sourceLocale: input.sourceLocale,
    items,
  }
}

export function agentReview(
  root: string,
  directory: string,
  locales: string[],
  features: Record<string, string>,
  tags: Record<string, string[]>,
  reviews: Reviews,
) {
  const storage = jsonCatalogs(directory, locales, features)
  const imports = importSession(root, directory, locales, features, tags, reviews)
  let guidanceRevision: string | undefined
  function review(input: unknown) {
    guidanceRevision = undefined
    const guidance = translationGuidance(root)
    const batch = parse(input, locales)
    const { locale, sourceLocale, id, agent } = batch
    const rows = storage.list()
    const lookup = new Map(rows.map((row) => [row.key, row.values]))
    const items = batch.items.map(({ key, source, before, after }) => {
      const values = lookup.get(key)
      const current = values?.[locale] ?? null
      const actual = values?.[sourceLocale] ?? null
      const proposal = after ?? ''
      const incomplete = !actual?.trim() || actual !== source || current !== before
      function problems(target: string | null) {
        const copy = { ...values }
        if (target === null) delete copy[locale]
        else copy[locale] = target
        const issues = diagnose(
          copy,
          locales.filter((code) => code === locale || code === sourceLocale || copy[code]?.trim()),
        ).flatMap((issue) => issue.problems.map((problem) => issue.locale + ' · ' + problem))
        const allowed = tags[key]
        if (target?.trim() && Array.isArray(allowed)) {
          const issue = richTextIssue(target, current?.trim() ? current : target, allowed)
          if (issue) issues.push(locale + ' · ' + issue)
        }
        return issues
      }
      const prior = incomplete ? [] : problems(current)
      const next = incomplete ? [] : problems(proposal)
      return {
        key,
        context: guidance.context(key),
        source: actual,
        before: current,
        after: proposal,
        incomplete,
        eligible: !incomplete && !next.length,
        existing: next.filter((issue) => prior.includes(issue)),
        introduced: next.filter((issue) => !prior.includes(issue)),
        resolved: prior.filter((issue) => !next.includes(issue)),
      }
    })
    const entries = items.filter((item) => item.eligible).map((item) => [item.key, item.after])
    const plan = imports.review(
      { locale, entries, namespace: '', missingOnly: false },
      { rows, label: 'Agent Review · ' + agent + ' · ' + id },
    )
    guidanceRevision = guidance.revision
    return {
      id,
      agent,
      locale,
      sourceLocale,
      items,
      terms: guidance.terms(locale),
      token: plan.token,
    }
  }
  function apply(input: unknown) {
    if (!record(input) || input.confirm !== true || Object.keys(input).length !== 3)
      throw new CatalogError('Confirm the selected translations.')
    if (guidanceRevision !== translationGuidance(root).revision) throw new MetadataConflict()
    return imports.apply(input)
  }
  return { review, apply }
}
export type AgentPreview = ReturnType<ReturnType<typeof agentReview>['review']>
