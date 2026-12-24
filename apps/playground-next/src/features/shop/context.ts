import type sv from '../../shared/i18n/sv.json'
import type { Coffee } from './products'

export type ShopContext = {
  market?: string | undefined
  locale: string
  messages: typeof sv
  href: (path?: string) => string
  price: (amount: number) => string
  origin: (product: Coffee) => string
}
