import { createRequire } from 'node:module'
import { expect, it } from 'vitest'

const next = createRequire(new URL('../../apps/playground-next/package.json', import.meta.url))
const react = createRequire(new URL('../../apps/playground-react/package.json', import.meta.url))
const messages = {
  plural: '{count, plural, =0 {none} one {# item} few {# few} many {# many} other {# other}}',
  ordinal: '{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}',
  choice: '{state, select, paid {Thanks, {name}} other {Pending}}',
  format: '{value, number} · {day, date, short}',
  rich: 'Read <strong>{name}</strong>',
}
function sample(runtime: ReturnType<typeof createRequire>, moduleName: string, locale: string) {
  const { createTranslator } = runtime(moduleName)
  const t = createTranslator({
    locale,
    messages,
    timeZone: 'UTC',
    onError: () => {},
    getMessageFallback: ({ key }: { key: string }) => 'fallback/' + key,
  })
  return {
    plural: [0, 1, 2, 5, 12, 22, 1.5].map((count) => t('plural', { count })),
    ordinal: [1, 2, 3, 11, 22].map((n) => t('ordinal', { n })),
    choice: t('choice', { state: 'paid', name: 'Ada' }),
    format: t('format', { value: 12345.6, day: new Date('2026-03-04T00:00:00Z') }),
    rich: t.rich('rich', { name: 'Ada', strong: (part: string) => '[' + part + ']' }),
    missing: t('absent'),
  }
}
it.each(['pl', 'sv', 'en'])('matches Next and React ICU output for %s', (locale) => {
  const actual = sample(react, 'use-intl', locale)
  const expected = sample(next, 'next-intl', locale)
  expect(expected).toMatchObject({
    choice: 'Thanks, Ada',
    rich: 'Read [Ada]',
    missing: 'fallback/absent',
  })
  if (locale === 'pl')
    expect(expected.plural.slice(1, 6)).toEqual(['1 item', '2 few', '5 many', '12 many', '22 few'])
  if (locale === 'en') expect(expected.ordinal).toEqual(['1st', '2nd', '3rd', '11th', '22nd'])
  expect(actual).toEqual(expected)
})
it('installs the standalone runtime in the React application', () => {
  expect(react('./package.json').dependencies['use-intl']).toBeDefined()
})
