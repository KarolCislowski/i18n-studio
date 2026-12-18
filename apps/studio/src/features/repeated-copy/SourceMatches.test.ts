import { expect, it } from 'vitest'
import { matchesSource } from './SourceMatches'
import { initialArguments, preserveCount } from '../translation-explorer/SourceArguments'
import type { SourceLocation } from '../../shared/candidate'
type Binding = NonNullable<SourceLocation['binding']>
it('matches only the exact rendered content of a local literal', () => {
  const binding: Binding = {
    kind: 'plain',
    parts: ['Home'],
    message: 'Home',
    args: [],
    origin: { name: 'title', line: 2, uses: 1 },
  }
  const item = {
    binding,
    canIntroduce: true,
    excluded: false,
    namespaces: [],
    text: 'Home',
    plain: false,
  }
  expect(matchesSource(item, 'Home')).toBe(true)
  expect(matchesSource(item, 'Home and Home')).toBe(false)
  expect(initialArguments(binding)).toEqual({ $target: 'definition' })
})
it('preserves escaped numbers and rewrites only ICU pound nodes', () => {
  expect(preserveCount("{count, plural, one {'#' one} other {# jobs}}")).toBe(
    "{count, plural, one {'#' one} other {{formattedCount} jobs}}",
  )
})
