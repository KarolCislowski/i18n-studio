import type { AgentPreview } from '../../../server/agentReview'
import type { CatalogRow } from '../../shared/catalog'

export function template(rows: CatalogRow[], sourceLocale: string, locale: string, prefix: string) {
  const items = rows
    .filter(
      ({ key, values }) =>
        values[sourceLocale]?.trim() && (!prefix || key === prefix || key.startsWith(prefix + '.')),
    )
    .map(({ key, values }) => ({
      key,
      source: values[sourceLocale],
      before: values[locale] ?? null,
      after: null,
    }))
  if (!items.length) throw Error('No matching source messages. Check the key prefix.')
  if (items.length > 500) throw Error('Choose a narrower prefix to include at most 500 keys.')
  const result = { version: 1, id: crypto.randomUUID(), agent: '', sourceLocale, locale, items }
  if (new Blob([JSON.stringify(result, null, 2)]).size >= 1024 * 1024)
    throw Error('Choose a smaller batch to stay under 1 MiB.')
  return result
}
export function feedback(
  batch: AgentPreview,
  selected: Set<string>,
  notes: Map<string, string>,
  applied: boolean,
) {
  const { id, agent, locale } = batch
  return {
    version: 1,
    id,
    agent,
    locale,
    items: batch.items.map((item) => ({
      key: item.key,
      decision: !item.eligible
        ? 'blocked'
        : !selected.has(item.key)
          ? 'skipped'
          : applied
            ? 'applied'
            : 'selected',
      incomplete: item.incomplete,
      newIssues: item.introduced.length,
      existingIssues: item.existing.length,
      resolvedIssues: item.resolved.length,
      note: notes.get(item.key) ?? '',
    })),
  }
}
