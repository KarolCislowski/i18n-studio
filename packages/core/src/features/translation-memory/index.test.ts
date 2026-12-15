import { expect, it } from 'vitest'
import { translationMemory } from './index'

const row = (key: string, sv: string, pl = 'Zapłać') => ({ key, values: { sv, pl } })
it('ranks exact and similar text per locale and limits stable results to three keys', () => {
  const search = translationMemory([
    row('z', 'Betala nu'),
    row('a', 'Betala nu'),
    row('exact', 'Betala'),
    row('more', 'Betala nu'),
    row('wrong', 'Något annat', 'Betala'),
    row('unrelated', 'Avbryt'),
  ])
  expect(search({ sv: '  BETALA  ' }).map((hit) => hit.key)).toEqual(['exact', 'a', 'more'])
  expect(search({ sv: 'Betala' }).map((hit) => hit.score)).toEqual([
    1,
    expect.any(Number),
    expect.any(Number),
  ])
  expect(search({ sv: 'Betala' })[1]?.score).toBeLessThan(1)
  expect(search({ sv: ' ' })).toEqual([])
  expect(search({ sv: 'Betala' }, 'exact').some((hit) => hit.key === 'exact')).toBe(false)
})
it('matches normalized Unicode across drafts once per key and rejects short partial matches', () => {
  const search = translationMemory([row('pay', 'Köp nu', 'Kup teraz'), row('ok', 'OK')])
  expect(search({ sv: 'Ko\u0308p   nu', pl: 'Kup teraz' })).toHaveLength(1)
  expect(search({ sv: 'Ko\u0308p nu' })[0]?.score).toBe(1)
  expect(search({ sv: 'OK' })[0]?.key).toBe('ok')
  expect(search({ sv: 'Kö' })).toEqual([])
})
it('checks ICU parameters, tags and options across all translations before suggesting a key', () => {
  const text = 'Betala idag {amount, number}'
  const search = translationMemory([
    row('safe', text, 'Zapłać {amount, number}'),
    row('broken', text, '{bad'),
    row('missing', text),
    row('renamed', text, 'Zapłać {price, number}'),
    row('typed', text, 'Zapłać {amount}'),
    row('tag', text, '<b>Zapłać {amount, number}</b>'),
    row('different', 'Betala idag {amount}', 'Zapłać {amount}'),
  ])
  expect(search({ sv: text }).map((hit) => hit.key)).toEqual(['safe'])
  expect(search({ sv: text, pl: '{other}' })).toEqual([])
  expect(search({ sv: '{broken' })).toEqual([])
  const select = '{state, select, paid {Betald} other {Annat}}'
  expect(
    translationMemory([row('choice', select, select.replace('paid', 'free'))])({ sv: select }),
  ).toEqual([])
})
it('allows different plural categories but ignores shared ICU syntax when comparing text', () => {
  const text = '{n, plural, one {# vara} other {# varor}}'
  const search = translationMemory([
    row('items', text, '{n, plural, one {# produkt} few {# produkty} other {# produktów}}'),
  ])
  expect(search({ sv: text })[0]?.key).toBe('items')
  expect(search({ sv: '{n, plural, one {# vecka} other {# veckor}}' })).toEqual([])
})
it('limits results after skipping keys that cannot fill the requested language', () => {
  const search = translationMemory([
    ...['a', 'b', 'c'].map((key) => ({ key, values: { sv: 'Betala' } })),
    row('d', 'Betala'),
  ])
  expect(
    search({ sv: 'Betala' }, undefined, (entry) => !!entry.values.pl).map((hit) => hit.key),
  ).toEqual(['d'])
})
it('only calls a match exact when normalized ICU source agrees too', () => {
  const source = 'Hej {name}, välkommen!'
  const search = translationMemory([row('greeting', source, 'Witaj {name}!')])
  expect(search({ sv: 'Hej , välkommen! {name}' })[0]?.score).toBeLessThan(1)
})
