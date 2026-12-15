import { createTranslator } from 'next-intl'
import { Pack } from './Artwork'
import type { Coffee } from './products'
import type { ShopContext } from './context'

type Props = { shop: ShopContext; product: Coffee }

export function Notes({ shop: { locale, messages }, product }: Props) {
  const t = createTranslator({ locale, messages, namespace: 'views.shop.notes' })
  switch (product.id) {
    case 'sol':
      return <span>{t('sol')}</span>
    case 'duna':
      return <span>{t('duna')}</span>
    case 'rio':
      return <span>{t('rio')}</span>
    case 'luna':
      return <span>{t('luna')}</span>
    case 'nora':
      return <span>{t('nora')}</span>
    case 'alto':
      return <span>{t('alto')}</span>
  }
}
export function CoffeeCard({ shop, product }: Props) {
  return (
    <article>
      <a href={shop.href(product.id)}>
        <Pack product={product} />
        <div className="caption">
          <strong>{product.name}</strong>
          <b>{shop.price(product.price)}</b>
        </div>
        <div className="meta">{shop.origin(product)} · 250 g</div>
        <Notes shop={shop} product={product} />
      </a>
    </article>
  )
}
