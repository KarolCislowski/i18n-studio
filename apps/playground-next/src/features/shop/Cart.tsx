import { useState } from 'react'
import { createTranslator } from 'next-intl'
import { Pack } from './Artwork'
import { changeQuantity, maxQuantity, summary, type Basket } from './basket'
import type { ShopContext } from './context'

type Props = { shop: ShopContext; basket: Basket; update: (next: Basket) => void }
export function Cart({ shop, basket, update }: Props) {
  const { locale, messages } = shop
  const t = createTranslator({ locale, messages, namespace: 'views.shop.cart' })
  const [confirmed, setConfirmed] = useState(false)
  const [pickup, setPickup] = useState(false)
  const { lines, count, subtotal, delivery, total } = summary(basket, pickup)
  if (!count)
    return (
      <section className="center">
        {confirmed ? <h1>{t('confirmed')}</h1> : <h1>{t('empty')}</h1>}
        <a className="primary" href={shop.href()}>
          {t('continue')}
        </a>
      </section>
    )
  return (
    <>
      <h1>{t('title')}</h1>
      <p aria-live="polite">{t('count', { count })}</p>
      <div className="cart">
        <div>
          {lines.map(({ product, amount, quantity }) => (
            <div className="line" key={product.id}>
              <Pack product={product} />
              <div>
                <a href={shop.href(product.id)}>{product.name}</a>
                <div className="meta">{shop.origin(product)} · 250 g</div>
                <div className="stepper">
                  <button
                    aria-label={t('less')}
                    disabled={quantity === 1}
                    onClick={() => update(changeQuantity(basket, product.id, -1))}
                  >
                    −
                  </button>
                  <output>{quantity}</output>
                  <button
                    aria-label={t('more')}
                    disabled={quantity === maxQuantity}
                    onClick={() => update(changeQuantity(basket, product.id, 1))}
                  >
                    +
                  </button>
                </div>
              </div>
              <div>
                <b>{shop.price(amount)}</b>
                <button
                  className="remove"
                  onClick={() => update(changeQuantity(basket, product.id, -quantity))}
                >
                  {t('remove')}
                </button>
              </div>
            </div>
          ))}
          <a className="back" href={shop.href()}>
            {t('continue')}
          </a>
        </div>
        <section className="summary">
          <fieldset>
            <legend>{t('delivery')}</legend>
            <label>
              <input
                type="radio"
                name="delivery"
                checked={!pickup}
                onChange={() => setPickup(false)}
              />
              <span>{t('home')}</span>
            </label>
            <label>
              <input
                type="radio"
                name="delivery"
                checked={pickup}
                onChange={() => setPickup(true)}
              />
              <span>{t('pickup')}</span>
            </label>
          </fieldset>
          <dl>
            <dt>{t('subtotal')}</dt>
            <dd>{shop.price(subtotal)}</dd>
            <dt>{t('delivery')}</dt>
            {delivery ? <dd>{shop.price(delivery)}</dd> : <dd>{t('free')}</dd>}
            <dt>
              <strong>{t('total')}</strong>
            </dt>
            <dd data-testid="total">
              <strong>{shop.price(total)}</strong>
            </dd>
          </dl>
          <button
            className="primary"
            onClick={() => {
              update({})
              setConfirmed(true)
            }}
          >
            {t('order')}
          </button>
        </section>
      </div>
    </>
  )
}
