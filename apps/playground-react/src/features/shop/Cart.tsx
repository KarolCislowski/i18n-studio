import { useTranslations } from 'use-intl'
import { useState } from 'react'
import type { Labels } from '../../shared/i18n'
import type { useBasket } from './basket'

export function Cart({ basket, price }: Labels & { basket: ReturnType<typeof useBasket> }) {
  const [ordered, confirm] = useState(false)
  const { lines, subtotal, delivery, change, clear } = basket
  const t = useTranslations('views.shop')
  return (
    <section className="cart">
      <h1>{t('cart.title')}</h1>
      {!lines.length ? (
        <h2 role="status">{ordered ? t('cart.confirmed') : t('cart.empty')}</h2>
      ) : (
        <>
          <p>{t('cart.count', { count: basket.count })}</p>
          {lines.map(({ coffee, quantity, amount }) => (
            <div className="line" key={coffee.id}>
              <a translate="no" href={'/shop/' + coffee.id}>
                {coffee.name}
              </a>
              <div className="filters">
                <button
                  aria-label={t('cart.less') + ' ' + coffee.name}
                  onClick={() => change(coffee.id, -1)}
                >
                  −
                </button>
                <span>{quantity}</span>
                <button
                  aria-label={t('cart.more') + ' ' + coffee.name}
                  disabled={quantity >= 99}
                  onClick={() => change(coffee.id, 1)}
                >
                  +
                </button>
                <button onClick={() => change(coffee.id, -quantity)}>{t('cart.remove')}</button>
              </div>
              <strong>{price(amount)}</strong>
            </div>
          ))}
          <p className="row">
            {t('cart.subtotal')}
            <span>{price(subtotal)}</span>
          </p>
          <p className="row">
            {t('cart.delivery')}
            <span>{delivery ? price(delivery) : t('cart.free')}</span>
          </p>
          <h2 className="row">
            {t('cart.total')}
            <span data-testid="total">{price(subtotal + delivery)}</span>
          </h2>
          <button
            className="primary"
            onClick={() => {
              clear()
              confirm(true)
            }}
          >
            {t('cart.order')}
          </button>
          <p>{t('cart.demo')}</p>
        </>
      )}
      <a href="/shop">← {t('cart.continue')}</a>
    </section>
  )
}
