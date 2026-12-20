import { it, expect } from 'vitest'
import { namespaces, filterRows } from './rows'
import type { TableRow } from '../../shared/catalog'
const rows: TableRow[] = [
  {
    key: 'ui.nav.pay',
    values: { sv: 'Betala', pl: '  ' },
    reviews: { sv: 'Approved', pl: 'Unreviewed' },
  },
  { key: 'ui.navbar.pay', values: { sv: 'Betala' }, reviews: { sv: 'Needs review' } },
  { key: 'plain', values: { pl: 'Zapłać' }, reviews: { pl: 'Approved' } },
]
it('filters by whole nested namespace and searches all source languages', () => {
  expect(namespaces(rows)).toEqual(['ui', 'ui.nav', 'ui.navbar'])
  expect(filterRows(rows, 'ui.nav', 'BETALA', 'pl', 'Missing')).toEqual(rows.slice(0, 1))
  expect(filterRows(rows, '', 'pay', 'sv', 'Needs review')).toEqual(rows.slice(1, 2))
  expect(filterRows(rows, '', '', 'pl', 'Unreviewed')).toEqual([])
  expect(filterRows(rows, '', '', 'sv', 'Missing')).toEqual(rows.slice(2))
})
it('filters source changes separately from manual reviews and missing translations', () => {
  const changed = {
    ...rows[1]!,
    changes: { sv: { locale: 'pl', before: 'Kup', after: 'Kup teraz' } },
  }
  expect(filterRows([...rows, changed], '', '', 'sv', 'Source changed')).toEqual([changed])
})
