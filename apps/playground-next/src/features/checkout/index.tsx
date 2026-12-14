import { createTranslator } from 'next-intl'
import pl from '../../shared/i18n/pl.json'
import sv from '../../shared/i18n/sv.json'
import ClientPayment from './ClientPayment'

const catalogs = { pl, sv }
export default function Checkout({
  locale,
  inspect = false,
  empty = false,
}: {
  locale: keyof typeof catalogs
  inspect?: boolean
  empty?: boolean
}) {
  const t = createTranslator({ locale, messages: catalogs[locale] })
  function translation(key: Parameters<typeof t>[0]) {
    return { label: t(key), marker: inspect ? { 'data-i18n-key': key } : {} }
  }
  if (empty) {
    const heading = translation('views.checkout.empty')
    return (
      <main>
        <h1 {...heading.marker}>{heading.label}</h1>
      </main>
    )
  }
  const title = translation('views.checkout.title')
  const product = translation('views.checkout.product')
  const payment = translation('ui.checkout.pay')

  return (
    <main>
      <h1 {...title.marker}>{title.label}</h1>
      <p>
        <span {...product.marker}>{product.label}</span>
        <strong>99 SEK</strong>
      </p>
      <button type="button" {...payment.marker}>
        {payment.label}
      </button>
      <ClientPayment {...translation('ui.common.pay')} />
    </main>
  )
}
