import { useState } from 'react'
import type { Labels } from '../../shared/i18n'
import type { useBasket } from './basket'

export function Cart({ basket, copy, price }: Labels & { basket: ReturnType<typeof useBasket> }) {
  const [ordered, confirm] = useState(false)
  const { lines, subtotal, delivery, change, clear } = basket
  const text = copy.cart
  return (
    <section className="cart">
      <h1>{text.title}</h1>
      {!lines.length ? (
        <h2 role="status">{ordered ? text.confirmed : text.empty}</h2>
      ) : (
        <>
          {lines.map(({ coffee, quantity, amount }) => (
            <div className="line" key={coffee.id}>
              <a translate="no" href={'/shop/' + coffee.id}>
                {coffee.name}
              </a>
              <div className="filters">
                <button
                  aria-label={text.less + ' ' + coffee.name}
                  onClick={() => change(coffee.id, -1)}
                >
                  −
                </button>
                <span>{quantity}</span>
                <button
                  aria-label={text.more + ' ' + coffee.name}
                  disabled={quantity >= 99}
                  onClick={() => change(coffee.id, 1)}
                >
                  +
                </button>
                <button onClick={() => change(coffee.id, -quantity)}>{text.remove}</button>
              </div>
              <strong>{price(amount)}</strong>
            </div>
          ))}
          <p className="row">
            {text.subtotal}
            <span>{price(subtotal)}</span>
          </p>
          <p className="row">
            {text.delivery}
            <span>{delivery ? price(delivery) : text.free}</span>
          </p>
          <h2 className="row">
            {text.total}
            <span data-testid="total">{price(subtotal + delivery)}</span>
          </h2>
          <button
            className="primary"
            onClick={() => {
              clear()
              confirm(true)
            }}
          >
            {text.order}
          </button>
          <p>{text.demo}</p>
        </>
      )}
      <a href="/shop">← {text.continue}</a>
    </section>
  )
}
