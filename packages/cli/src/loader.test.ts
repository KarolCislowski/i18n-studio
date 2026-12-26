import { replacement } from './jsx'
import { expect, it } from 'vitest'
import instrument from './loader'

it.each([
  [
    "import {createTranslator} from 'next-intl'",
    'createTranslator({locale,messages})',
    'ui.checkout.pay',
  ],
  ["import {useTranslations as translate} from 'next-intl'", "translate('ui.common')", 'pay'],
  [
    "import {getTranslations} from 'next-intl/server'",
    "await getTranslations({locale,namespace:'ui.common'})",
    'pay',
  ],
])('tracks literal keys from %s', (imports, factory, key) => {
  const code = `${imports}
 async function Payment(){
 const t = ${factory}
 return <button type="button">{t('${key}', {count:1})}</button>
 }`
  const expected = key === 'pay' ? 'ui.common.pay' : key
  const result = instrument(code)
  expect(result).toBe(code.replace('<button', '<button data-i18n-key={"' + expected + '"}'))
  expect(instrument(result)).toBe(result)
})

it('preserves explicit markers and skips ambiguous or unrelated expressions', () => {
  const code = `import {useTranslations} from 'next-intl'
 const t=useTranslations()
 const dynamic=useTranslations(name)
 function other(t){return <b>{t('wrong')}</b>}
 const content=<>
 <b data-i18n-key="override">{t('a')}</b>
 <b>{t(key)}</b><b>{dynamic('key')}</b>
 <b>{t('a')} {t('b')}</b>
 <Label>{t('a')}</Label>
 <input placeholder={t(key)} />
 </>`
  expect(instrument(code)).toBe(code)
})

it('handles multiple translators without changing text or markup structure', () => {
  const source = `'use client'
 import {useTranslations} from "next-intl"
 const a=useTranslations('one'), b=useTranslations('two')
 const buttons=<><button>{a('pay')}</button><button>{b('pay')}</button></>`
  expect(instrument(source)).toContain(
    '<button data-i18n-key={"one.pay"}>{a(\'pay\')}</button><button data-i18n-key={"two.pay"}>{b(\'pay\')}</button>',
  )
})

it('resolves a local constant label while leaving mutable and shadowed values alone', () => {
  const source = `import {useTranslations} from 'next-intl'
 const t=useTranslations('cart')
 const title=t('title')
 let changing=t('total')
 function other(title){return <b>{title}</b>}
 const content=<><h1>{title}</h1><p>{changing}</p></>`
  expect(instrument(source)).toBe(source.replace('<h1>', '<h1 data-i18n-key={"cart.title"}>'))
})

it('marks static JSX copy even in files without a translator', () => {
  const source = `const content=<><p>Free shipping</p><span>{'Kup teraz'}</span><b>配送無料</b></>`
  expect(instrument(source)).toBe(source.replace(/<(p|span|b)>/g, '<$1 data-i18n-static="">'))
  expect(instrument(instrument(source))).toBe(instrument(source))
})

it('skips prices, dynamic values, non-copy elements and explicit opt-outs', () => {
  const source = `import {useTranslations} from 'next-intl'
 const content=<>
 <strong>99 SEK</strong><span>EUR 19.95</span><i>42%</i><b>★</b>
 <p>{user.name}</p><p>Hello {name}</p><span>{t('title')}</span>
 <code>example</code><script>example</script><textarea>example</textarea>
 <span data-i18n-key="label">Label</span>
 <div translate="no"><span>Brand name</span></div>
 <div contentEditable>Draft</div><Button>Label</Button>
 </>`
  expect(instrument(source)).toBe(source)
})

it('identifies repeated literals by project-relative file, line and offset', () => {
  const source = '<><b>Same</b>\n<b>Same</b></>'
  const output = instrument.call(
    { resourcePath: '/app/src/page.tsx', getOptions: () => ({ root: '/app' }) },
    source,
  )
  expect(output).toContain('src/page.tsx')
  expect(output).not.toContain('/app/')
  expect(output).toContain('line\\":2')
  expect(output).toContain('offset\\":17')
})

it('changes only the selected literal with a scoped translator and escapes keys', () => {
  const source = `import {useTranslations as useT} from 'next-intl'
 function Card(){const copy=useT('cart');return <><b>Same</b><b>Same</b></>}`
  const result = replacement(source, source.lastIndexOf('Same'), "cart.it's")
  expect(result?.updated).toBe(source.replace('Same</b></>', "{copy('it\\'s')}</b></>"))
  expect(replacement(source, source.lastIndexOf('Same'), 'other.pay')).toBeUndefined()
})
it.each([
  'const t=other()',
  'const a=useTranslations(), b=useTranslations()',
  'const t=useTranslations(dynamic)',
])('refuses uncertain bindings %s', (init) => {
  const source = `import {useTranslations} from 'next-intl'
 function Card(){${init};return <b>Same</b>}`
  expect(replacement(source, source.indexOf('Same'), 'cart.pay')).toBeUndefined()
})

it('never reuses a translator shadowed by a parameter', () => {
  const source = `import {createTranslator} from 'next-intl'
 const t=createTranslator({locale,messages})
 function Card(t){return <b>Same</b>}`
  expect(replacement(source, source.indexOf('Same'), 'cart.pay')).toBeUndefined()
})

it('preserves indentation around a multiline literal', () => {
  const source = `import {useTranslations} from 'next-intl'
 const t=useTranslations()
 const el=<p>
   Free shipping
 </p>`
  const updated = replacement(source, source.indexOf('Free shipping'), 'shipping')?.updated
  expect(updated).toBe(source.replace('Free shipping', "{t('shipping')}"))
})

it('tracks translated attributes independently of child text on native elements', () => {
  const source = `import {useTranslations} from 'next-intl'
 const t=useTranslations('cart'), hint=t('hint')
 const view=<><input aria-label={t('label')} placeholder={hint} aria-description={t('help')} />
 <button title={t('tip')}>{t('pay')}</button><img alt={t('image')} /></>`
  const output = instrument(source)
  for (const [name, key] of Object.entries({
    'aria-label': 'label',
    placeholder: 'hint',
    'aria-description': 'help',
    title: 'tip',
    key: 'pay',
    alt: 'image',
  })) {
    expect(output).toContain('data-i18n-' + name + '={"cart.' + key + '"}')
  }
  expect(instrument(output)).toBe(output)
})
it('skips overridden attributes, custom components, ID references and input values', () => {
  const source = `import {useTranslations} from 'next-intl'
 const t=useTranslations()
 const view=<><input placeholder={t('hint')} {...props} />
 <Input aria-label={t('label')} /><input value={t('secret')} aria-labelledby={t('id')} />
 <img data-i18n-alt="manual" alt={t('other')} /></>`
  expect(instrument(source)).toBe(source)
})

it('marks rich translations without changing renderer functions or unrelated methods', () => {
  const source = `import {useTranslations} from 'next-intl'
 const t=useTranslations('cart')
 const view=<><p>{t.rich('help',{link:chunks=><a href="/help">{chunks}</a>})}</p><b>{t.raw('help')}</b></>`
  expect(instrument(source)).toBe(source.replace('<p>', '<p data-i18n-key={"cart.help"}>'))
})

it('keeps document translation disabled without hiding UI text or losing local exclusions', () => {
  const source =
    '<html translate="no"><body><button>Send</button><div translate="no"><span>Brand</span></div></body></html>'
  expect(instrument(source)).toBe(source.replace('<button>', '<button data-i18n-static="">'))
})

it('tracks imported UI labels and preserves their source after translation', () => {
  const code = `import {Typography as Heading, Button} from '@example/ui'
import Link from 'next/link'
import {useTranslations} from 'next-intl'
export function Hero(){const t=useTranslations(); return <><Heading>Explore the collection</Heading><Button>{'Continue'}</Button><Link href="/">{t('home')}</Link></>}`
  const result = instrument.call(
    { resourcePath: '/app/hero.tsx', getOptions: () => ({ root: '/app' }) },
    code,
  )
  expect(result).toContain('<Heading data-i18n-static=')
  expect(result).toContain('<Button data-i18n-static=')
  expect(result).toContain('<Link data-i18n-key={"home"}')
  expect(instrument(result)).toBe(result)
  const updated = replacement(code, code.indexOf('Explore'), 'heading')?.updated
  expect(updated).toBe(code.replace('Explore the collection', "{t('heading')}"))
  expect(instrument(updated!)).toContain('<Heading data-i18n-key={"heading"}')
})

it('leaves non-label component contracts, local exclusions and dynamic data alone', () => {
  const code = `import {Button, Typography, Provider} from '@example/ui'
const content=<><Provider>Internal</Provider><Typography translate="no">Brand</Typography><Button>{person.name}</Button><Button>Tools <span/></Button></>`
  expect(instrument(code)).toBe(code)
})

it.each(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])(
  'preserves props and indentation when translating a multiline %s label',
  (tag) => {
    const code = `import {useTranslations} from 'next-intl'
export function Hero(){
  const t=useTranslations()
  return <${tag} className={styles.heroHeader} sx={{ mb: 2 }}>
            Get Hired Faster
          </${tag}>
}`
    const result = instrument.call(
      { resourcePath: '/app/hero.tsx', getOptions: () => ({ root: '/app' }) },
      code,
    )
    expect(result).toContain('<' + tag + ' data-i18n-static=')
    expect(replacement(code, code.indexOf('Get Hired Faster'), 'hero.title')?.updated).toBe(
      code.replace('Get Hired Faster', "{t('hero.title')}"),
    )
  },
)

it.each([
  ['25 000 jobs', '25000', '{count, plural, other {# jobs}}'],
  ['{stats.total} jobs', 'stats.total', '{count, plural, other {# jobs}}'],
  ['{jobs.toLocaleString()} jobs', 'jobs', '{count, plural, other {# jobs}}'],
  ['Hello {user.name}', 'user.name', 'Hello {name}'],
  ['Page {page} of {total}', 'page', 'Page {page, number} of {total, number}'],
  ['{price} SEK', 'price', '{price, number, ::currency/SEK}'],
  ['{discount}%', 'discount', '{discount, number}%'],
  ['Joined {date}', 'date', 'Joined {date, date}'],
  ["{jobs === 1 ? 'job' : 'jobs'}", 'jobs', '{count, plural, =1 {job} other {jobs}}'],
  ['{`Welcome ${user.name}`}', 'user.name', 'Welcome {name}'],
])('attaches source bindings for %s without changing children', (jsx, expression, message) => {
  const source = `export function Hero({jobs,stats,user,page,total,price,discount,date}:{jobs:number,stats:{total:number},user:{name:string},page:number,total:number,price:number,discount:number,date:Date}){return <H1>${jsx}</H1>}`
  const result = instrument.call(
    { resourcePath: '/app/Hero.tsx', getOptions: () => ({ root: '/app' }) },
    source,
  )
  const marker = result.match(/data-i18n-static=\{(".*?")\}>/)?.[1]
  expect(marker).toBeDefined()
  const location = JSON.parse(JSON.parse(marker!))
  expect(location.binding.message).toBe(message)
  expect(location.binding.args[0].expression).toBe(expression)
  expect(result).toContain('>' + jsx + '</H1>')
  expect(instrument(result)).toBe(result)
})

it.each([
  '{run()} jobs',
  '{user.name.toLocaleString()} jobs',
  '{jobs++} jobs',
  '{data[index]} jobs',
  '{jobs} <b>jobs</b>',
  '{jobs.toLocaleString("pl")} jobs',
])('does not auto-bind %s', (jsx) => {
  const source = `function Hero(jobs:number,user:{name:string}){return <h1>${jsx}</h1>}`
  expect(
    instrument.call(
      { resourcePath: '/app/Hero.tsx', getOptions: () => ({ root: '/app' }) },
      source,
    ),
  ).not.toContain('binding')
})

it('includes local translator namespaces with source markers for creator suggestions', () => {
  const source =
    "import {useTranslations} from 'next-intl';export function Nav(){const t=useTranslations('ui.nav');return <a>Home</a>}"
  const result = instrument.call(
    { resourcePath: '/app/Nav.tsx', getOptions: () => ({ root: '/app' }) },
    source,
  )
  const marker = result.match(/data-i18n-static=\{(".*?")\}>/)?.[1]
  expect(JSON.parse(JSON.parse(marker!)).namespaces).toEqual(['ui.nav'])
})

it('takes a single loader options snapshot for workspace markers and refresh', () => {
  let reads = 0
  const result = instrument.call(
    {
      resourcePath: '/project/ui/Button.tsx',
      getOptions() {
        reads++
        return { root: '/project/app', workspaces: [{ directory: '/project/ui', path: 'ui' }] }
      },
    },
    '<button>Submit</button>',
  )
  expect(result).toContain('@workspace/ui/Button.tsx')
  expect(reads).toBe(1)
})
