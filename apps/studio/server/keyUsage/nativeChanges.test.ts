import { afterEach, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { fileReviews } from '../refactoring/reviews'
import { keyChanges } from './changes'
import { usageScanner } from './report'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const move = { key: 'shop.cart.pay', target: 'shop.cart.submit' }
const config = `import i from 'i18next'
import {initReactI18next} from 'react-i18next'
import en from './shop/en.json'
import pl from './shop/pl.json'
i.use(initReactI18next).init({defaultNS:'shop',resources:{en:{shop:en},pl:{shop:pl}}})`
const source = `import {useTranslation as useText,Trans as Msg} from 'react-i18next'
export function Cart(){
 const {t:label}=useText('shop',{keyPrefix:'cart'})
 const [tr]=useText()
 return <><button>{label('pay')}</button><p>{label('other')}</p>
 <Msg ns="shop" i18nKey="cart.pay">Pay</Msg><Msg t={label} i18nKey={'pay'}/>
 {tr("shop:cart.pay")} {tr('cart.pay')} <span>cart.pay</span></>
}`
function fixture(text = source) {
  const root = mkdtempSync(join(tmpdir(), 'native-keys-'))
  roots.push(root)
  const write = (path: string, data: string) => writeFileSync(join(root, path), data)
  const read = (path: string) => readFileSync(join(root, path), 'utf8')
  const shop = join(root, 'shop')
  mkdirSync(shop)
  const locales = ['en', 'pl']
  for (const code of locales) {
    write(code + '.json', '{}')
    write(
      'shop/' + code + '.json',
      JSON.stringify({ cart: { pay: code === 'en' ? 'Pay' : 'Zapłać', other: 'OK' } }),
    )
  }
  write(
    'package.json',
    JSON.stringify({
      dependencies: {
        react: '19',
        'react-dom': '19',
        vite: '8',
        i18next: '25',
        'react-i18next': '16',
      },
    }),
  )
  write('i18n.ts', config)
  write('Cart.tsx', text)
  const reviews = fileReviews(root, join(root, 'state'))
  const scan = usageScanner(root, locales, () => jsonCatalogs(root, locales, { shop }).list())
  return {
    write,
    read,
    reviews,
    scan: () => scan(new AbortController().signal),
    ...keyChanges(root, root, locales, { shop }, {}, reviews),
  }
}
it('renames scoped calls and Trans literals together and undoes the entire batch', async () => {
  const { review, apply, read, reviews, scan } = fixture()
  const row = (await scan()).keys.find((row) => row.key === move.key)!
  expect(row.uses).toHaveLength(5)
  expect(row.uses[0]).toMatchObject({ component: 'Cart', role: 'Button' })
  await expect(review({ ...move, target: null })).rejects.toThrow(/in use/)
  const plan = await review(move)
  expect(plan.replacements).toHaveLength(5)
  expect(read('Cart.tsx')).toBe(source)
  await apply(plan.token)
  expect(read('Cart.tsx')).toBe(
    source
      .replaceAll("'pay'", "'submit'")
      .replaceAll('cart.pay', 'cart.submit')
      .replace('<span>cart.submit', '<span>cart.pay'),
  )
  expect(JSON.parse(read('shop/pl.json')).cart).toEqual({ submit: 'Zapłać', other: 'OK' })
  const [entry] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  await reviews.query({ ...entry, action: 'undo' })
  expect(read('Cart.tsx')).toBe(source)
  expect(JSON.parse(read('shop/en.json')).cart.pay).toBe('Pay')
})
it('refreshes default namespace evidence and refuses stale moves', async () => {
  const { scan, review, write, apply, read } = fixture()
  await scan()
  const preview = await review(move)
  write('i18n.ts', config.replace("defaultNS:'shop'", "defaultNS:'other'"))
  expect((await scan()).keys.find((row) => row.key === 'other.cart.pay')?.uses).toHaveLength(1)
  await expect(apply(preview.token)).rejects.toThrow(/changed|namespace/i)
  expect(read('Cart.tsx')).toBe(source)
})
it.each([
  'label(key)',
  '<Msg i18nKey={key}/>',
  'pass(label)',
  "<Msg {...props} i18nKey='cart.pay'/>",
  "tr('cart.pay',{ns:dynamic})",
])('blocks unresolved references in %s', async (expression) => {
  const { review } = fixture(source.replace('return <>', 'return <>{' + expression + '}'))
  await expect(review(move)).rejects.toThrow(/dynamic|ambiguous/i)
})
it.each(['common.submit', 'shop.other.submit', 'shop.cart.bad:key'])(
  'blocks incompatible target %s',
  async (target) => {
    await expect(fixture().review({ ...move, target })).rejects.toThrow(/namespace|prefix/i)
  },
)
it('blocks detaching a plural or context family', async () => {
  const { write, review } = fixture()
  write('shop/en.json', '{"cart":{"pay":"Pay","pay_one":"Pay once"}}')
  await expect(review(move)).rejects.toThrow(/plural|context/i)
  await expect(review({ key: 'shop.cart.pay_one', target: null })).rejects.toThrow(
    /plural|context/i,
  )
})

it.each([
  "import { t as translate } from 'i18next'; translate('cart.pay')",
  "import {useTranslation} from 'react-i18next'; function Card(){const api=useTranslation();return pass(api.t)}",
  "import {useTranslation} from 'react-i18next'; function Card(){const {t}=useTranslation();return {t}}",
  "import {useTranslation} from 'react-i18next'; function Card(){const {t}=useTranslation();return t('cart.pay',{context:'male'})}",
  "import {useTranslation} from 'react-i18next'; function Card(){const {t}=useTranslation();return t('cart.pay',{returnObjects:true})}",
])('refuses indirect or contextual uses in %s', async (extra) => {
  const { write, review } = fixture()
  write('Extra.ts', extra)
  await expect(review(move)).rejects.toThrow(/dynamic|ambiguous|context/i)
})
it('blocks nested i18next catalog references', async () => {
  const { write, review } = fixture()
  write('shop/en.json', '{"cart":{"pay":"Pay","title":"$t(cart.pay)"}}')
  await expect(review(move)).rejects.toThrow(/nested/i)
})
it('retains the native scan when React DOM is absent from the app manifest', async () => {
  const { write, review } = fixture()
  write(
    'package.json',
    JSON.stringify({
      dependencies: { vite: '8', react: '19', i18next: '25', 'react-i18next': '16' },
    }),
  )
  await expect(review({ ...move, target: null })).rejects.toThrow(/in use|runtime/i)
})
it('splits selected native uses without broadening the translator scope', async () => {
  const { scan, review, apply, read } = fixture()
  const row = (await scan()).keys.find((row) => row.key === move.key)!
  const preview = await review({ ...move, split: { revision: row.revision, indices: [0, 1] } })
  expect(preview.remaining).toBe(3)
  await apply(preview.token)
  expect(read('Cart.tsx')).toContain("label('submit')")
  expect(read('Cart.tsx')).toContain('i18nKey="cart.submit"')
  expect(read('Cart.tsx')).toContain("i18nKey={'pay'}")
  expect(JSON.parse(read('shop/pl.json')).cart).toMatchObject({ pay: 'Zapłać', submit: 'Zapłać' })
})

it('merges compatible native placeholders and blocks different argument contracts', async () => {
  const { write, read, compare, review, apply } = fixture()
  const request = { key: move.key, target: 'shop.cart.other' }
  for (const code of ['en', 'pl'])
    write(
      'shop/' + code + '.json',
      JSON.stringify({ cart: { pay: 'Pay {{amount}}', other: 'Pay {{name}}' } }),
    )
  expect(() => compare(request)).toThrow(/placeholder/i)
  for (const code of ['en', 'pl'])
    write(
      'shop/' + code + '.json',
      JSON.stringify({ cart: { pay: 'Pay {{amount}}', other: 'Pay {{amount}}' } }),
    )
  const { revision } = compare(request)
  const plan = await review({ ...request, merge: { revision, choices: {} } })
  await apply(plan.token)
  expect(read('Cart.tsx')).toContain("label('other')")
  expect(JSON.parse(read('shop/pl.json')).cart).toEqual({ other: 'Pay {{amount}}' })
})
it.each([
  'return pass(useText)',
  'const api=useText();return pass(api)',
  "const {t}=useText(['shop','common']);return t('cart.pay')",
])('blocks unresolved hook usage in %s', async (body) => {
  const { review } = fixture(
    "import {useTranslation as useText} from 'react-i18next'; export function Cart(){" + body + '}',
  )
  await expect(review(move)).rejects.toThrow(/dynamic|ambiguous/i)
})
