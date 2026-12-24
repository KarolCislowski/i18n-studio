'use client'

import { useEffect, useState } from 'react'
import { createTranslator } from 'next-intl'
import { type Coffee } from './products'
import { readBasket, summary, freeDelivery, type Basket } from './basket'
import { Catalog } from './Catalog'
import { Product } from './Product'
import { Cart } from './Cart'
import type { ShopContext } from './context'
import './shop.css'

type ShopPage = 'catalog' | 'cart' | Coffee
type Props = Pick<ShopContext, 'locale' | 'messages' | 'market'> & {
  page: ShopPage
  suffix?: string
  direction?: 'ltr' | 'rtl'
  region?: string
  currency?: string
}
const storageKey = 'fika.basket'
export default function Shop({
  page,
  market,
  locale,
  messages,
  suffix = '',
  direction = 'ltr',
  region = locale,
  currency = 'SEK',
}: Props) {
  const [basket, setBasket] = useState<Basket>({})
  useEffect(() => {
    try {
      setBasket(readBasket(sessionStorage.getItem(storageKey) ?? '{}'))
    } catch {
      /* Storage may be disabled in embedded previews. */
    }
  }, [])
  function update(next: Basket) {
    setBasket(next)
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      /* Keep the current page interactive. */
    }
  }
  const t = createTranslator({ locale, messages, namespace: 'views.shop' })
  const countryNames = new Intl.DisplayNames(locale, { type: 'region' })
  const money = new Intl.NumberFormat(region, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  })
  const shop: ShopContext = {
    market,
    locale,
    messages,
    href: (path = '') => '/shop' + (path ? '/' + path : '') + suffix,
    price: money.format,
    origin: (product) => countryNames.of(product.country) ?? product.country,
  }
  return (
    <div className="shop" lang={locale} dir={direction}>
      <div className="notice">{t('nav.shipping', { amount: shop.price(freeDelivery) })}</div>
      <header>
        <a href={shop.href()} className="logo" translate="no">
          <i aria-hidden="true" />
          fika.
        </a>
        <a href={shop.href()}>{t('nav.shop')}</a>
        <a href={shop.href('cart')} className="bag">
          <svg
            width="20"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M4 8h16l1 14H3L4 8Zm4 2V6a4 4 0 0 1 8 0v4" />
          </svg>
          <span>{t('nav.cart')}</span>
          <b>{summary(basket).count}</b>
        </a>
      </header>
      <main>
        {page === 'catalog' ? (
          <Catalog shop={shop} />
        ) : page === 'cart' ? (
          <Cart shop={shop} basket={basket} update={update} />
        ) : (
          <Product shop={shop} product={page} basket={basket} update={update} />
        )}
      </main>
      <footer>
        <strong translate="no">fika.</strong>
        <span>{t('cart.demo')}</span>
      </footer>
    </div>
  )
}
