import { useState } from 'react'
import { createTranslator } from 'next-intl'
import { localizedMedia } from '../../shared/i18n/media/resolveMedia'
import { Pack } from './Artwork'
import { Notes, CoffeeCard } from './CoffeeCard'
import { coffees, type Coffee } from './products'
import { changeQuantity, maxQuantity, type Basket } from './basket'
import type { ShopContext } from './context'

type Props = { shop: ShopContext; product: Coffee; basket: Basket; update: (next: Basket) => void }
export function Product({ shop, product, basket, update }: Props) {
  const { locale, messages } = shop
  const media = localizedMedia(locale, shop.market)
  const lesson = product.method === 'espresso' ? media('shop.brew.lesson') : undefined
  const captions = media.details('shop.brew.lesson').captions
  const guide =
    product.method === 'espresso' ? media('shop.brew.espresso') : media('shop.brew.filter')
  const t = createTranslator({ locale, messages, namespace: 'views.shop.product' })
  const catalog = createTranslator({ locale, messages, namespace: 'views.shop.catalog' })
  const [added, setAdded] = useState(false)
  const related = coffees.filter((coffee) => coffee.id !== product.id).slice(0, 3)
  return (
    <>
      <a className="back" href={shop.href()}>
        <span aria-hidden="true">←</span> <span>{t('back')}</span>
      </a>
      <div className="detail">
        <Pack product={product} />
        <section>
          <div className="meta">{shop.origin(product)} · 250 g</div>
          <h1>{product.name}</h1>
          <p>
            <Notes shop={shop} product={product} />
          </p>
          <strong className="price">{shop.price(product.price)}</strong>
          <button
            className="primary"
            disabled={basket[product.id] === maxQuantity}
            onClick={() => {
              update(changeQuantity(basket, product.id, 1))
              setAdded(true)
            }}
          >
            {t('add')}
          </button>
          {added && (
            <div role="status" className="added">
              <span>{t('added')}</span>
              <a href={shop.href('cart')}>{t('open')}</a>
            </div>
          )}
          <dl>
            <dt>{t('origin')}</dt>
            <dd>{shop.origin(product)}</dd>
            <dt>{t('method')}</dt>
            {product.method === 'espresso' ? (
              <dd>{catalog('espresso')}</dd>
            ) : (
              <dd>{catalog('filter')}</dd>
            )}
            <dt>{t('roast')}</dt>
            <dd>{t('level', { level: product.roast })}</dd>
          </dl>
          <details open>
            <summary>{t('brew')}</summary>
            {guide && <img className="brew-guide" src={guide} width={1200} height={352} alt="" />}
            {lesson && (
              <video
                key={lesson + locale}
                aria-label={t('brew')}
                className="brew-guide"
                controls
                preload="metadata"
                playsInline
                src={lesson}
              >
                {captions && (
                  <track kind="captions" src={captions.src} srcLang={captions.srcLang} default />
                )}
              </video>
            )}
            <p>{t('recipe', { method: product.method })}</p>
          </details>
        </section>
      </div>
      <h2>{t('related')}</h2>
      <div className="cards">
        {related.map((item) => (
          <CoffeeCard key={item.id} shop={shop} product={item} />
        ))}
      </div>
    </>
  )
}
