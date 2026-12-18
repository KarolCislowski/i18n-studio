import { it, expect } from 'vitest'
import { keyIdeas, exactKeys } from './keyIdeas'
const source = { path: 'src/features/checkout/index.tsx', line: 1, offset: 1, revision: 'abc' }
const row = (key: string, sv = 'Example', pl = 'Przykład') => ({ key, values: { sv, pl } })
it('uses the view and feature without repeating a prefix or copying route parameters', () => {
  expect(keyIdeas(source, 'Free shipping', 'Checkout', [])).toEqual(['views.checkout.freeShipping'])
  expect(
    keyIdeas({ ...source, path: 'src/app/jobs/[id]/page.tsx' }, 'Apply now', undefined, []),
  ).toEqual(['views.jobs.applyNow'])
  expect(
    keyIdeas({ ...source, path: '@workspace/packages/ui/src/Header.tsx' }, 'Log in', 'Home', []),
  ).toEqual(['ui.header.logIn', 'views.home.logIn'])
})
it('uses a label identifier and follows the neighboring key convention', () => {
  expect(
    keyIdeas(
      {
        ...source,
        binding: {
          kind: 'plural',
          message: '',
          args: [],
          parts: [],
          origin: { name: 'jobCountLabel', line: 1, uses: 1 },
        },
      },
      '25 000 jobs',
      'Checkout',
      [row('views.checkout.start-now')],
    ),
  ).toEqual(['views.checkout.job-count'])
})
it('avoids leaf and namespace conflicts and never suggests an ambiguous scope', () => {
  const scoped = { ...source, namespaces: ['cart'] }
  expect(keyIdeas(scoped, 'Save now', 'Checkout', [row('cart.saveNow.title')])).toEqual([])
  expect(keyIdeas(scoped, 'Save now', 'Checkout', [row('cart')])).toEqual([])
  expect(keyIdeas(scoped, 'Save now', 'Checkout', [row('cart.saveNow')])).toEqual([])
  expect(keyIdeas(scoped, 'Save now', 'Checkout', [])).toEqual(['cart.saveNow'])
  expect(keyIdeas({ ...source, namespaces: ['cart', 'cart'] }, 'Save', 'Checkout', [])).toEqual([])
  expect(keyIdeas(source, 'constructor', 'Checkout', [])).toEqual([])
})
it('offers only compatible exact translations and ranks on-screen keys first', () => {
  const rows = [
    row('a', 'Save'),
    row('b', 'Save'),
    row('c', 'save'),
    row('d', 'Save', '{name}'),
    row('e', 'Save', ''),
  ]
  expect(exactKeys(rows, { sv: 'Save' }, 'sv', ['b'], []).map((r) => r.key)).toEqual(['b', 'a'])
  expect(exactKeys(rows, { sv: 'Save', pl: 'Zapisz' }, 'sv', [], [])).toEqual([])
  expect(exactKeys(rows, { pl: 'Save' }, 'sv', [], [])).toEqual([])
  expect(
    exactKeys(
      [row('cart.save', 'Save'), row('ui.save', 'Save')],
      { sv: 'Save' },
      'sv',
      [],
      ['cart'],
    ).map((r) => r.key),
  ).toEqual(['cart.save'])
})
it('builds interpolated keys from static words without rendered profile values', () => {
  const binding = {
    kind: 'variables' as const,
    message: 'Welcome {name}',
    parts: ['Welcome ', ''],
    args: [{ name: 'name', expression: 'user.name', choices: ['user.name'] }],
  }
  expect(keyIdeas({ ...source, binding }, 'Welcome Emma', 'Checkout', [])).toEqual([
    'views.checkout.welcome',
  ])
})
