import type { TableRow } from '../../shared/catalog'
export function namespaces(rows: TableRow[]) {
  const names = new Set<string>()
  for (const { key } of rows) {
    for (let i = key.indexOf('.'); i !== -1; i = key.indexOf('.', i + 1)) names.add(key.slice(0, i))
  }
  return [...names].sort()
}
export function statusOf(row: TableRow, locale: string) {
  return row.values[locale]?.trim() ? row.reviews[locale] : 'Missing'
}
export function filterRows(
  rows: TableRow[],
  namespace: string,
  query: string,
  locale: string,
  status: string,
) {
  const search = query.trim().toLowerCase()
  return rows.filter(
    (row) =>
      (!namespace || row.key.startsWith(namespace + '.')) &&
      (status === 'Source changed'
        ? Boolean(row.changes?.[locale]) && statusOf(row, locale) !== 'Missing'
        : !status || statusOf(row, locale) === status) &&
      (!search ||
        row.key.toLowerCase().includes(search) ||
        Object.values(row.values).some((text) => text.toLowerCase().includes(search))),
  )
}
