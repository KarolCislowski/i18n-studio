import { it, expect, vi, afterEach } from 'vitest'
import { studioVite } from './vite'
afterEach(() => vi.unstubAllEnvs())
async function transform(source: string) {
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4404')
  const plugin = studioVite({ i18next: { defaultNS: 'shop' } })
  if (!plugin) throw Error('Missing plugin')
  plugin.configResolved({ root: '/shop' })
  return (await plugin.transform(source, '/shop/App.tsx'))?.code ?? source
}
it('marks scoped calls and Trans parents, keeping fallback text out of static inspection', async () => {
  const code =
    await transform(`import {useTranslation as useText,Trans as Message} from 'react-i18next'
 function App(){
 const {t:label}=useText('cart',{keyPrefix:'summary'})
 return <><h1>{label('title')}</h1><p><Message i18nKey="shipping">Free shipping</Message></p><button>{label(key)}</button></>
 }`)
  expect(code).toContain('<h1 data-i18n-key={"cart.summary.title"}>')
  expect(code).toContain('<p data-i18n-key={"shop.shipping"}>')
  expect(code).not.toContain('data-i18n-static')
  expect(code).toContain('<button>')
})
it('avoids guessing a mixed container or replacing manual markers', async () => {
  const code = await transform(`import {useTranslation,Trans} from 'react-i18next'
 function App(){const {t}=useTranslation()
 return <><div>{t('title')}<Trans i18nKey="note"/></div><h1 data-i18n-key="mine">{t('title')}</h1></>}`)
  expect(code.match(/data-i18n-key/g)).toHaveLength(1)
  expect(code).toContain('data-i18n-key="mine"')
})
it('suggests keys inside the bound namespace and prefix or the configured default', async () => {
  const code = await transform(`import {useTranslation as useText} from 'react-i18next'
 export function Cart(){const {t:label}=useText('cart',{keyPrefix:'summary'});return <p>Back</p>}`)
  expect(code).toContain('cart.summary')
  expect(await transform('export const Card=()=> <p>Back</p>')).toContain('shop')
})
