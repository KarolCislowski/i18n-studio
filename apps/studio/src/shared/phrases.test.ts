import { expect, it } from 'vitest'
import { repeatedPhrases } from './phrases'

it('includes a single exact search target only on request, preserving exclusions', () => {
  const items = ['Show offers', 'Show offers', 'Save', 'Send'].map((text, index) => ({
    text,
    excluded: index === 1,
    role: 'Text',
  }))
  expect(repeatedPhrases(items)).toEqual([])
  expect(repeatedPhrases(items, 'Show offers')).toEqual([['Show offers', [items[0]]]])
})
