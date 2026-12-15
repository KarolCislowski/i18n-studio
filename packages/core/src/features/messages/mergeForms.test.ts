import { expect, it } from 'vitest'
import { mergeForms } from './mergeForms'

const base = '{n, plural, =0 {None} one {One} few {Few} other {# items}}'
it('combines different selectors and keeps the file order and untouched syntax', () => {
  const file = '{n, plural, other {# items}  one {<b>One</b>} few {Few} =0 {None}}'
  const draft = base.replace('Few', "'{few}' {name}")
  expect(mergeForms(base, file, draft)).toEqual({
    value: file.replace('Few', "'{few}' {name}"),
    conflicts: [],
  })
})
it('requires a separate decision for each divergent form and accepts identical edits', () => {
  const file = base.replace('One', 'A').replace('Few', 'B').replace('None', 'Zero')
  const draft = base.replace('One', 'X').replace('Few', 'Y').replace('None', 'Zero')
  expect(mergeForms(base, file, draft)?.conflicts).toEqual([
    { id: 'one', file: 'A', draft: 'X' },
    { id: 'few', file: 'B', draft: 'Y' },
  ])
  expect(
    mergeForms(
      base,
      file,
      draft,
      new Map([
        ['one', 'file'],
        ['few', 'draft'],
      ]),
    )?.value,
  ).toBe(file.replace('B', 'Y'))
})
it('merges additions and removals and distinguishes empty text from deletion', () => {
  const file = base.replace('one {One} ', '').replace('None', 'Zero')
  const draft = base.replace('few {Few} ', '').replace('other', 'many {Many} other')
  expect(mergeForms(base, file, draft)?.value).toBe(
    '{n, plural, =0 {Zero} many {Many} other {# items}}',
  )
  const edited = base.replace('One', '')
  expect(mergeForms(base, file, edited)?.conflicts).toEqual([
    { id: 'one', file: undefined, draft: '' },
  ])
  expect(mergeForms(base, file, edited, new Map([['one', 'draft']]))?.value).toContain('one {}')
  expect(mergeForms(base, file, edited, new Map([['one', 'file']]))?.value).toBe(file)
})
it('handles nested select and ordinal options with the same selector name', () => {
  const source = '{role, select, user {{n, selectordinal, one {#st} other {#th}}} other {Guest}}'
  const file = source.replace('#st', 'First').replace('#th', 'Last')
  const draft = source.replace('#th', 'Final').replace('Guest', 'Visitor')
  const result = mergeForms(source, file, draft, new Map([['user / other', 'draft']]))
  expect(result?.conflicts).toEqual([{ id: 'user / other', file: 'Last', draft: 'Final' }])
  expect(result?.value).toBe(draft.replace('#st', 'First'))
})
it('falls back to manual merging for incompatible messages', () => {
  for (const draft of [
    'Plain',
    'Broken {',
    base.replace('n,', 'x,'),
    base.replace('plural', 'selectordinal'),
    base.replace('plural,', 'plural, offset:1 '),
    'prefix ' + base,
  ]) {
    expect(mergeForms(base, base.replace('One', 'Single'), draft)).toBeNull()
  }
})
it('preserves compact separators and explicit plural offsets', () => {
  const message = '{n,plural,offset:1 =1{Only me}one{One more}other{# more}}'
  const file = message.replace('Only me', 'Just me')
  const draft = message.replace('One more', 'Another')
  expect(mergeForms(message, file, draft)?.value).toBe(file.replace('One more', 'Another'))
})
it('flags incompatible concurrent additions and a deleted draft option', () => {
  const source = '{status, select, paid {Paid} other {Pending}}'
  const file = '{status, select, paid {Done} failed {Failed} other {Pending}}'
  const draft = '{status, select, failed {Try again} other {Waiting}}'
  const result = mergeForms(
    source,
    file,
    draft,
    new Map([
      ['paid', 'draft'],
      ['failed', 'file'],
    ]),
  )
  expect(result?.conflicts).toEqual([
    { id: 'paid', file: 'Done', draft: undefined },
    { id: 'failed', file: 'Failed', draft: 'Try again' },
  ])
  expect(result?.value).toBe('{status, select, failed {Failed} other {Waiting}}')
})
