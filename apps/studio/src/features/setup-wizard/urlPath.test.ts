import { it, expect } from 'vitest'
import { validSegment, validBasePath } from './urlPath'
it('limits editable values to literal path segments', () => {
  for (const bad of ['[id]', '../foo', 'a/b', 'a?b', '%2e', '..', '', '#test', 'a b'])
    expect(validSegment(bad)).toBe(false)
  expect(validSegment('żółć')).toBe(true)
  for (const bad of ['//host', '/a//b', '/a/..', '/a/', 'a']) expect(validBasePath(bad)).toBe(false)
})
