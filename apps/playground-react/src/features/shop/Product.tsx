import { useTranslations } from 'use-intl'
import { useState } from 'react'
import type { Labels } from '../../shared/i18n'
import type { Coffee } from './products'
import { Bag } from './Bag'

export function Product({
  coffee,
  price,
  country,
  add,
}: { coffee: Coffee; add: () => void } & Labels) {
  const [added, setAdded] = useState(false)
  const t = useTranslations('views.shop')
  return (
    <>
      <a href="/shop">← {t('product.back')}</a>
      <section className="detail">
        <Bag coffee={coffee} />
        <div>
          <h1 translate="no">{coffee.name}</h1>
          <p>{t('notes.' + coffee.id)}</p>
          <p>
            {t('product.origin')} · {country(coffee.origin)}
          </p>
          <p>
            {t('product.method')} · {t('catalog.' + coffee.method)}
          </p>
          <h2>{price(coffee.price)}</h2>
          <button
            className="primary"
            onClick={() => {
              add()
              setAdded(true)
            }}
          >
            {t('product.add')}
          </button>
          {added && (
            <p role="status">
              {t('product.added')} · <a href="/shop/cart">{t('product.open')} →</a>
            </p>
          )}
        </div>
      </section>
    </>
  )
}
