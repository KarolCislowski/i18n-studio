import { describe, it, expect } from 'vitest'
import { resolveProject, parseCommand, projectHtml } from './project'
const input = {
  appOrigin: 'http://localhost:3200',
  studioPort: 4500,
  messages: './messages',
  languages: { en: 'English', de: 'German' },
  views: [{ name: 'Product', path: '/item/42?color=blue' }],
  groups: { Content: ['Product'] },
}
describe('project configuration', () => {
  it('resolves catalogs relative to the consumer and exposes only preview settings', () => {
    const project = resolveProject('/tmp/demo', input)
    expect(project.directory).toBe('/tmp/demo/messages')
    expect(project.origin).toBe('http://localhost:4500')
    expect(project.client).toEqual({
      appOrigin: input.appOrigin,
      languages: input.languages,
      views: input.views,
      groups: input.groups,
    })
  })
  it('keeps the preview cookie on the same host for IPv4 projects', () => {
    expect(
      resolveProject('/tmp/demo', { ...input, appOrigin: 'http://127.0.0.1:3200' }).origin,
    ).toBe('http://127.0.0.1:4500')
  })
  it.each([
    { views: [] },
    { views: [{ name: 'A', path: '//example.com' }] },
    { views: [{ name: 'A', path: '/\\example.com' }] },
    { languages: {} },
    { languages: { '../sv': 'Swedish' } },
    { messages: '../outside' },
    { appOrigin: 'https://example.com' },
    { appOrigin: 'http://localhost:0' },
    { studioPort: 3200 },
    { studioPort: 0 },
    { groups: { bad: 'oops' } },
  ])('rejects invalid settings %j', (patch) => {
    expect(() => resolveProject('/tmp/demo', { ...input, ...patch })).toThrow()
  })
  it('passes through arguments without shell interpretation', () => {
    expect(parseCommand(['dev', '--', 'next', 'dev', '--hostname', 'localhost', 'a b'])).toEqual([
      'next',
      'dev',
      '--hostname',
      'localhost',
      'a b',
    ])
  })
  it.each([[], ['dev'], ['dev', '--'], ['build', '--', 'next']])(
    'rejects an invalid command',
    (...args) => {
      expect(() => parseCommand(args)).toThrow(/dev --/)
    },
  )
})
it('passes only valid rich text tag lists through the project configuration', () => {
  const richTextTags = { 'cart.help': ['link', 'strong'] }
  expect(resolveProject('/tmp/demo', { ...input, richTextTags }).client.richTextTags).toEqual(
    richTextTags,
  )
  expect(() =>
    resolveProject('/tmp/demo', { ...input, richTextTags: { bad: ['a href='] } }),
  ).toThrow(/tag/i)
})

it('resolves feature catalogs privately and validates their ownership', () => {
  const project = (featureCatalogs: unknown) =>
    resolveProject('/tmp/demo', { ...input, featureCatalogs })
  const configured = project({ cart: 'src/features/cart/i18n' })
  expect(configured.featureCatalogs).toEqual({ cart: '/tmp/demo/src/features/cart/i18n' })
  expect(configured.client).not.toHaveProperty('featureCatalogs')
  for (const invalid of [
    { cart: '../outside' },
    { 'cart.title': 'cart' },
    { cart: 'messages' },
    { cart: 'cart', shop: './cart' },
    { constructor: 'cart' },
    [],
  ])
    expect(() => project(invalid)).toThrow()
})

it('embeds the preview settings as inert JSON and preserves HTML-like language labels', () => {
  const client = resolveProject('/tmp/demo', {
    ...input,
    languages: { en: 'English </script> & $&' },
  }).client
  const html = projectHtml('<head></head>', client)
  const content = html.match(
    /^<head><script id="studio-project" type="application\/json">([^<]+)<\/script><\/head>$/,
  )
  expect(content).not.toBeNull()
  expect(JSON.parse(content![1]!)).toEqual({ ...client, nodeVersion: process.versions.node })
})

it('passes validated fallback chains to the inspector', () => {
  const fallbacks = { de: 'en' }
  expect(resolveProject('/tmp/demo', { ...input, fallbacks }).client.fallbacks).toEqual(fallbacks)
  for (const invalid of [{ en: 'en' }, { en: 'de', de: 'en' }, { fr: 'en' }, { de: 'fr' }])
    expect(() => resolveProject('/tmp/demo', { ...input, fallbacks: invalid })).toThrow()
})

it('isolates activity by catalog directory and identifies configured views across reordering', () => {
  const client = resolveProject('/tmp/demo', input).client
  function ids(directory: string, reversed = false) {
    const views: typeof client.views = [client.views[0], { name: 'Home', path: '/' }]
    if (reversed) views.reverse()
    const html = projectHtml('<head></head>', { ...client, views }, 'studio-project', directory)
    expect(html).not.toContain(directory)
    return JSON.parse(html.split('application/json">')[1]!.split('<')[0]!).activity
  }
  const a = ids('/tmp/demo/messages')
  expect(a).toBeDefined()
  expect(ids('/tmp/other/messages').scope).not.toEqual(a.scope)
  expect(ids('/tmp/demo/messages', true).views).toEqual([...a.views].reverse())
  expect(a.views[0]).not.toEqual(a.views[1])
  expect(JSON.stringify(a)).not.toContain('color=blue')
})
