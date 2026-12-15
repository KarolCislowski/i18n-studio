import { expect, it } from 'vitest'
import { previewForms } from './previewForms'
it('follows nested select and ordinal options and drops inactive controls', () => {
  const source =
    '{role, select, user {{rank, selectordinal, one {#st} two {#nd} other {#th}}} other {Guest}}'
  const user = previewForms(source, 'en', { role: 'user', rank: '22' })
  expect(user?.text).toBe('22nd')
  expect(user?.controls.map((c) => c.selector)).toEqual(['user', 'two'])
  const fallback = previewForms(source, 'en', { role: 'removed', rank: '22' })
  expect(fallback?.text).toBe('Guest')
  expect(fallback?.controls.map((c) => c.argument)).toEqual(['role'])
})
it('uses exact numbers before applying offsets and respects locale decimals', () => {
  const source = '{n, plural, offset:1 =1 {Just me} one {One more} other {# more}}'
  expect(previewForms(source, 'en', {})?.text).toBe('Just me')
  expect(previewForms(source, 'en', { n: '2' })?.text).toBe('One more')
  expect(previewForms(source, 'pl', { n: '3.5' })?.text).toBe('2,5 more')
})
it('keeps the input available without formatting a blank or invalid sample', () => {
  const source = '{count, plural, other {# items}}'
  for (const count of ['', 'Infinity', 'NaN']) {
    const preview = previewForms(source, 'en', { count })
    expect(preview?.controls[0]?.argument).toBe('count')
    expect(preview?.text).toBeNull()
  }
})
it('avoids stale or fabricated output for malformed messages and missing renderers', () => {
  expect(previewForms('Plain', 'en', {})).toBeNull()
  expect(previewForms('{bad', 'en', {})).toBeNull()
  const source = '{state, select, linked {<link>Go</link>} other {Wait}}'
  expect(previewForms(source, 'en', { state: 'linked' })?.text).toBeNull()
  expect(previewForms(source, 'en', {})?.text).toBe('Wait')
})
it('preserves the outer sample when the same selector falls back in a nested form', () => {
  const source = '{role, select, user {{role, select, admin {Admin} other {Member}}} other {Guest}}'
  expect(previewForms(source, 'en', { role: 'user' })?.text).toBe('Member')
})
it('uses the supplied count for a repeated number argument without extra controls', () => {
  const source = '{n, plural, other {Total {n, number}}}'
  const result = previewForms(source, 'en', { n: '1234' })
  expect(result?.controls).toHaveLength(1)
  expect(result?.text).toBe('Total 1,234')
})
