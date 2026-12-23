import { afterEach, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileReviews } from './refactoring/reviews'
import { agentReview } from './agentReview'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const pay = { key: 'shop.pay', source: 'Pay', before: 'Płać', after: 'Zapłać' }
const user = { key: 'user', source: 'Hello {name}', before: null, after: 'Witaj {who}' }
const batch = {
  version: 1,
  id: 'cart-42',
  agent: 'Codex',
  sourceLocale: 'en',
  locale: 'pl',
  items: [pay, user],
}
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'studio-agent-'))
  roots.push(root)
  const dir = join(root, 'messages')
  mkdirSync(dir)
  const file = join(dir, 'pl.json')
  const source = join(dir, 'en.json')
  const original = '{"shop":{"pay":"Płać"},"other":"local"}'
  writeFileSync(file, original)
  writeFileSync(source, '{"user":"Hello {name}","shop":{"pay":"Pay"}}')
  const history = fileReviews(root, join(root, 'history'))
  const session = agentReview(root, dir, ['en', 'pl'], {}, {}, history)
  return { root, session, history, file, original, source }
}
it('compares only recorded keys and applies reviewed choices as one reversible batch', async () => {
  const { session, file, original, history } = fixture()
  const result = session.review(batch)
  expect(result.items.map((item) => item.key)).toEqual(['shop.pay', 'user'])
  expect(result.items[0]?.eligible).toBe(true)
  expect(result.items[1]?.introduced.length).toBeGreaterThan(0)
  expect(result.items[1]?.resolved).toContain('pl · Missing translation')
  expect(readFileSync(file, 'utf8')).toBe(original)
  const input = { token: result.token, keys: ['shop.pay'], confirm: true }
  for (const choice of [
    { ...input, keys: ['user'] },
    { ...input, keys: ['other'] },
    { ...input, confirm: false },
  ])
    expect(() => session.apply(choice)).toThrow()
  session.apply(input)
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
    shop: { pay: 'Zapłać' },
    other: 'local',
  })
  expect(() => session.apply(input)).toThrow()
  const [entry] = (await history.query({ action: 'history' })) as {
    token: string
    revision: string
    label: string
  }[]
  expect(entry?.label).toContain('cart-42')
  await history.query({ ...entry, action: 'undo' })
  expect(readFileSync(file, 'utf8')).toBe(original)
})
it('blocks incomplete evidence and preserves pre-existing findings separately', () => {
  const { session, file } = fixture()
  writeFileSync(file, '{"user":"Hej {who}","shop":{"pay":"Moje"}}')
  const result = session.review({ ...batch, items: [pay, { ...user, before: 'Hej {who}' }] })
  expect(result.items[0]).toMatchObject({ eligible: false, incomplete: true })
  expect(result.items[1]?.existing.length).toBeGreaterThan(0)
  expect(result.items[1]?.introduced).toEqual([])
  expect(result.items[1]?.eligible).toBe(false)
})
it('rejects duplicate or unsupported proposals and stale approvals', () => {
  const { session, file, source, original } = fixture()
  for (const invalid of [
    { version: 2 },
    { locale: 'en' },
    { locale: 'xx' },
    { sourceLocale: 'pl' },
    { items: [pay, pay] },
    { items: [{ ...pay, path: '../file' }] },
    { agent: '' },
    { items: [] },
  ]) {
    expect(() => session.review({ ...batch, ...invalid })).toThrow()
  }
  const result = session.review(batch)
  writeFileSync(source, '{}')
  expect(() => session.apply({ token: result.token, keys: ['shop.pay'], confirm: true })).toThrow()
  expect(readFileSync(file, 'utf8')).toEqual(original)
})
it('displays local context and rejects approvals after guidance changes', () => {
  const { session, root, file, original } = fixture()
  const guidance = join(root, 'i18n-studio.metadata.json')
  const data = {
    version: 1,
    messages: {
      'shop.pay': { description: 'Payment action', usage: 'Footer', tone: 'Formal', limit: 18 },
    },
    reviews: {},
    glossary: { pl: [{ avoid: 'Płać', preferred: 'Zapłać' }] },
  }
  writeFileSync(guidance, JSON.stringify(data))
  const plan = session.review(batch)
  expect(plan.items[0]?.context).toEqual(data.messages['shop.pay'])
  expect(plan.terms).toEqual(data.glossary.pl)
  writeFileSync(guidance, JSON.stringify({ ...data, glossary: {} }))
  expect(() => session.apply({ token: plan.token, keys: ['shop.pay'], confirm: true })).toThrow(
    /changed/i,
  )
  expect(readFileSync(file, 'utf8')).toBe(original)
})
it('prevents a blocked-only batch from applying a previously reviewed token', () => {
  const { session } = fixture()
  const plan = session.review(batch)
  const other = session.review({ ...batch, items: [user] })
  expect(other.items[0]?.eligible).toBe(false)
  expect(() => session.apply({ token: plan.token, keys: ['shop.pay'], confirm: true })).toThrow()
})
