import { readSession, saveSession } from '../../shared/session'
import { useState } from 'react'
import { coffees, type Coffee } from './products'

type Items = Partial<Record<Coffee['id'], number>>
const key = 'fika.cart'
function restore() {
  const items: Items = {}
  try {
    const saved = JSON.parse(readSession(key) ?? '{}')
    for (const { id } of coffees) {
      const quantity = saved?.[id]
      if (Number.isInteger(quantity) && quantity > 0 && quantity <= 99) items[id] = quantity
    }
  } catch {
    return {}
  }
  return items
}

export function useBasket(empty: boolean) {
  const [items, setItems] = useState<Items>(restore)
  function save(next: Items) {
    saveSession(key, JSON.stringify(next))
    setItems(next)
  }
  function change(id: Coffee['id'], delta: number) {
    save({ ...items, [id]: Math.min(99, Math.max(0, (items[id] ?? 0) + delta)) })
  }
  const lines = empty
    ? []
    : coffees.flatMap((coffee) => {
        const quantity = items[coffee.id]
        return quantity ? [{ coffee, quantity, amount: quantity * coffee.price }] : []
      })
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const subtotal = lines.reduce((sum, line) => sum + line.amount, 0)
  return {
    lines,
    change,
    count,
    subtotal,
    delivery: subtotal >= 250 || !count ? 0 : 39,
    clear: () => save({}),
  }
}
