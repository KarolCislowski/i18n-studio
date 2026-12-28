import { useTranslations } from 'use-intl'
import { Languages, useLabels, type Language } from '../../shared/i18n'
import { coffees } from './products'
import { useBasket } from './basket'
import { Catalog } from './Catalog'
import { Product } from './Product'
import { Cart } from './Cart'
import './shop.css'

type Route = { slug: string; empty: boolean }
export function Shop(props: Route) {
  return <Languages>{(change) => <Store {...props} switchTo={change} />}</Languages>
}
function Store({ slug, empty, switchTo }: Route & { switchTo: (code: Language) => void }) {
  const labels = useLabels()
  const { language } = labels
  const t = useTranslations('views.shop.nav')
  const coffee = coffees.find((item) => item.id === slug)
  const basket = useBasket(empty)
  return (
    <>
      <header>
        <a href="/shop" className="brand" translate="no">
          fika.
        </a>
        <a href="/shop">{t('shop')}</a>
        <div className="filters" translate="no">
          {(['sv', 'pl'] as const).map((code) => (
            <button
              key={code}
              lang={code}
              aria-pressed={language === code}
              onClick={() => switchTo(code)}
            >
              {code === 'sv' ? 'Svenska' : 'Polski'}
            </button>
          ))}
        </div>
        <a className="cartLink" href="/shop/cart">
          <span>{t('cart')}</span> · {basket.count}
        </a>
      </header>
      <main>
        {slug === 'cart' ? (
          <Cart {...labels} basket={basket} />
        ) : coffee ? (
          <Product {...labels} coffee={coffee} add={() => basket.change(coffee.id, 1)} />
        ) : (
          <Catalog {...labels} />
        )}
      </main>
    </>
  )
}
