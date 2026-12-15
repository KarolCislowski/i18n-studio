import { coffees, type ProductId } from './products'

export type Basket = Partial<Record<ProductId, number>>
export const maxQuantity = 99
export const freeDelivery = 250

export function readBasket(input: string): Basket {
  const basket: Basket = {}
  try {
    const saved: unknown = JSON.parse(input)
    if (saved && typeof saved === 'object') {
      for (const { id } of coffees) {
        const quantity: unknown = Reflect.get(saved, id)
        if (
          typeof quantity === 'number' &&
          Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= maxQuantity
        )
          basket[id] = quantity
      }
    }
  } catch {
    return {}
  }
  return basket
}

export function changeQuantity(basket: Basket, id: ProductId, delta: number) {
  const next = { ...basket }
  const quantity = (basket[id] ?? 0) + delta
  if (quantity <= 0) delete next[id]
  else next[id] = Math.min(quantity, maxQuantity)
  return next
}

export function summary(basket: Basket, pickup = false) {
  const lines = coffees.flatMap((product) => {
    const quantity = basket[product.id] ?? 0
    return quantity ? [{ product, quantity, amount: quantity * product.price }] : []
  })
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  const delivery = pickup || subtotal >= freeDelivery || !count ? 0 : 39
  return { lines, count, subtotal, delivery, total: subtotal + delivery }
}
