import type { regionalSample } from './regionalSample'
import { createTranslator } from 'next-intl'
import pl from '../../shared/i18n/pl.json'
import sv from '../../shared/i18n/sv.json'
import './discount.css'
import ClientPayment from './ClientPayment'

export const checkoutLabels = {
  'views.checkout.itemCount': { count: 1 },
  'views.checkout.price': { amount: 99, currency: 'SEK' },
  'views.checkout.deliveryDay': { position: 2 },
  'views.checkout.paymentStatus': { status: 'pending' },
}
const catalogs = { pl, sv }
export default function Checkout({
  locale,
  empty = false,
  messages = catalogs[locale],
  rtl = false,
  sample,
  labels = checkoutLabels,
}: {
  locale: keyof typeof catalogs
  empty?: boolean
  messages?: typeof sv
  rtl?: boolean
  labels?: typeof checkoutLabels
  sample?: ReturnType<typeof regionalSample>
}) {
  const t = createTranslator({ locale, messages })
  const direction = rtl ? 'rtl' : sample?.direction
  if (empty) {
    return (
      <main dir={direction}>
        <h1>{t('views.checkout.empty')}</h1>
      </main>
    )
  }
  return (
    <main dir={direction}>
      <h1>{t('views.checkout.title')}</h1>
      <span>{t('views.checkout.itemCount', labels['views.checkout.itemCount'])}</span>
      <p>
        <span>{t('views.checkout.product')}</span>
        {sample ? (
          <strong>{sample.price}</strong>
        ) : (
          <strong>{t('views.checkout.price', labels['views.checkout.price'])}</strong>
        )}
      </p>
      <small>Free shipping</small>
      <small>{t('views.checkout.deliveryDay', labels['views.checkout.deliveryDay'])}</small>
      {sample && (
        <small>
          {sample.times.map(({ instant, text }) => (
            <time key={instant} dateTime={instant} style={{ display: 'block' }}>
              {text}
            </time>
          ))}
        </small>
      )}
      <small>{t('views.checkout.paymentStatus', labels['views.checkout.paymentStatus'])}</small>
      <label htmlFor="discount">{t('views.checkout.discountLabel')}</label>
      <input id="discount" placeholder={t('views.checkout.discountHint')} />
      <button type="button">{t('ui.checkout.pay')}</button>
      <ClientPayment locale={locale} common={messages.ui.common} />
      <div className="offer">
        {t.rich('views.checkout.offer', {
          shop: 'Nord',
          link: (chunks) => <a href="#discount">{chunks}</a>,
          strong: (chunks) => <b>{chunks}</b>,
        })}
      </div>
    </main>
  )
}
