import { createTranslator } from 'next-intl'
import pl from '../../shared/i18n/pl.json'
import sv from '../../shared/i18n/sv.json'

const catalogs = { pl, sv }
export default function Checkout({ locale }: { locale: keyof typeof catalogs }) {
  const t = createTranslator({ locale, messages: catalogs[locale] })
  return (
    <main>
      <h1>{t('views.checkout.title')}</h1>
      <p>
        {t('views.checkout.product')} <strong>99 SEK</strong>
      </p>
      <button disabled>{t('ui.checkout.pay')}</button>
    </main>
  )
}
