import { useState } from 'react'
import type { Labels } from '../../shared/i18n'
import type { Coffee } from './products'
import { Bag } from './Bag'

export function Product({
  coffee,
  copy,
  price,
  country,
  add,
}: { coffee: Coffee; add: () => void } & Labels) {
  const [added, setAdded] = useState(false)
  const text = copy.product
  return (
    <>
      <a href="/shop">← {text.back}</a>
      <section className="detail">
        <Bag coffee={coffee} />
        <div>
          <h1 translate="no">{coffee.name}</h1>
          <p>{copy.notes[coffee.id]}</p>
          <p>
            {text.origin} · {country(coffee.origin)}
          </p>
          <p>
            {text.method} · {copy.catalog[coffee.method]}
          </p>
          <h2>{price(coffee.price)}</h2>
          <button
            className="primary"
            onClick={() => {
              add()
              setAdded(true)
            }}
          >
            {text.add}
          </button>
          {added && (
            <p role="status">
              {text.added} · <a href="/shop/cart">{text.open} →</a>
            </p>
          )}
        </div>
      </section>
    </>
  )
}
