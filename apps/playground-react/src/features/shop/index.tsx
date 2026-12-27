import { readSession, saveSession } from '../../shared/session'
import { useState, useEffect } from 'react'
import { localize, type Language } from '../../shared/i18n'
import { coffees } from './products'
import { useBasket } from './basket'
import { Catalog } from './Catalog'
import { Product } from './Product'
import { Cart } from './Cart'
import './shop.css'

export function Shop({ slug, empty }: { slug: string; empty: boolean }) {
  const [language, setLanguage] = useState<Language>(() =>
    readSession('fika.language') === 'pl' ? 'pl' : 'sv',
  )
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  function switchTo(code: Language) {
    saveSession('fika.language', code)
    setLanguage(code)
  }
  const labels = localize(language)
  const coffee = coffees.find((item) => item.id === slug)
  const basket = useBasket(empty)
  return (
    <>
      <header>
        <a href="/shop" className="brand" translate="no">
          fika.
        </a>
        <a href="/shop">{labels.copy.nav.shop}</a>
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
          {labels.copy.nav.cart} · {basket.count}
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
