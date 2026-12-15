import { useState } from 'react'
import { createTranslator } from 'next-intl'
import { coffees } from './products'
import { CoffeeCard } from './CoffeeCard'
import { CoffeeArt } from './Artwork'
import type { ShopContext } from './context'

export function Catalog({ shop }: { shop: ShopContext }) {
  const { locale, messages } = shop
  const t = createTranslator({ locale, messages, namespace: 'views.shop.catalog' })
  const [method, setMethod] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('featured')
  const results = coffees.filter(
    (product) =>
      (method === 'all' || product.method === method) &&
      (product.name + ' ' + shop.origin(product))
        .toLocaleLowerCase(locale)
        .includes(query.trim().toLocaleLowerCase(locale)),
  )
  if (sort !== 'featured')
    results.sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price))
  return (
    <>
      <section className="hero">
        <div>
          <h1>{t('title')}</h1>
          <p>{t('intro')}</p>
        </div>
        <CoffeeArt />
      </section>
      <div className="tools">
        <div className="filters">
          <button aria-pressed={method === 'all'} onClick={() => setMethod('all')}>
            {t('all')}
          </button>
          <button aria-pressed={method === 'filter'} onClick={() => setMethod('filter')}>
            {t('filter')}
          </button>
          <button aria-pressed={method === 'espresso'} onClick={() => setMethod('espresso')}>
            {t('espresso')}
          </button>
          <button aria-pressed={method === 'decaf'} onClick={() => setMethod('decaf')}>
            {t('decaf')}
          </button>
        </div>
        <label className="search">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" />
          </svg>
          <input
            type="search"
            placeholder={t('search')}
            aria-label={t('search')}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>
      <div className="sort">
        <span aria-live="polite">{t('results', { count: results.length })}</span>
        <select
          aria-label={t('sort')}
          value={sort}
          onChange={(event) => setSort(event.target.value)}
        >
          <option value="featured">{t('featured')}</option>
          <option value="low">{t('low')}</option>
          <option value="high">{t('high')}</option>
        </select>
      </div>
      <div className="cards">
        {results.map((product) => (
          <CoffeeCard key={product.id} product={product} shop={shop} />
        ))}
      </div>
      {!results.length && (
        <div className="center">
          <h2>{t('empty')}</h2>
          <button
            className="primary"
            onClick={() => {
              setMethod('all')
              setQuery('')
            }}
          >
            {t('clear')}
          </button>
        </div>
      )}
    </>
  )
}
