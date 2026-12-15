import { expect, it } from 'vitest'
import { readRichText, serializeRichText, richTextIssue } from './richText'
const tags = ['link', 'strong']
const source = 'Read <link>the <strong>terms</strong></link> for { name }.'
it('moves whole tags and arguments while preserving untouched ICU spelling', () => {
  const parts = readRichText(source, tags)
  expect(parts?.map((part) => part.kind)).toEqual(['text', 'tag', 'text', 'variable', 'text'])
  if (!parts) throw new Error('Expected rich text')
  expect(serializeRichText(parts)).toBe(source)
  expect(
    serializeRichText([...parts.slice(3, 4), ...parts.slice(1, 2), ...parts.slice(0, 1)]),
  ).toBe('{ name }<link>the <strong>terms</strong></link>Read ')
  expect(richTextIssue(serializeRichText([...parts].reverse()), source, tags)).toBeNull()
})
it('round trips edited literals as text even with ICU syntax, markup and apostrophes', () => {
  const parts = readRichText('<link>Read</link>', tags)
  const tag = parts?.[0]
  if (tag?.kind !== 'tag') throw new Error('Expected a tag')
  for (const value of [
    "Don't {pay} <img> & '",
    '<script>alert(1)</script>',
    "a 'quote' } {",
    "it's fine",
  ]) {
    const updated = serializeRichText([{ ...tag, children: [{ kind: 'text', value }] }])
    expect(readRichText(updated, tags)?.[0]).toMatchObject({
      kind: 'tag',
      children: [{ kind: 'text', value }],
    })
  }
})
it('reports unknown, missing and malformed tags or incompatible variables', () => {
  expect(richTextIssue(source.replaceAll('strong', 'script'), source, tags)).toMatch(
    /Unknown tag.*script/,
  )
  expect(richTextIssue('<link>Bad</strong>', source, tags)).toMatch(/Invalid ICU/)
  expect(richTextIssue('<link>{name}</link>', source, tags)).toMatch(/Missing tag.*strong/)
  expect(richTextIssue(source.replace('{ name }', '{name, number}'), source, tags)).toMatch(/name/)
})
it('leaves unsupported formats and unknown tags in source mode', () => {
  for (const value of [
    'Hello {name}',
    '<link>{n, plural, other {#}}</link>',
    '<video>Test</video>',
    '<link>{date, date}</link>',
    '<link>broken',
  ])
    expect(readRichText(value, tags)).toBeNull()
})

it('keeps adjacent quoted text literal after moving a tag', () => {
  const parts = readRichText("'{a}'<link>Go</link>'{b}'", tags)
  if (!parts?.[0] || !parts[1] || !parts[2]) throw new Error('Expected three parts')
  const updated = serializeRichText([parts[0], parts[2], parts[1]])
  expect(readRichText(updated, tags)?.[0]).toMatchObject({ kind: 'text', value: '{a}{b}' })
})
it('allows replacing an unknown tag with a configured renderer', () => {
  expect(richTextIssue('<link>Read</link>', '<old>Read</old>', tags)).toBeNull()
})
