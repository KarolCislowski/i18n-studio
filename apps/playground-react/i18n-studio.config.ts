import type { StudioConfig } from 'dev-i18n-studio'

export default {
  appOrigin: 'http://localhost:5173',
  studioPort: 4403,
  messages: 'src/shared/i18n',
  languages: { sv: 'Swedish', pl: 'Polish' },
  views: [
    { name: 'Coffee shop', path: '/shop' },
    { name: 'Product details', path: '/shop/duna' },
    { name: 'Shopping cart', path: '/shop/cart' },
    { name: 'Empty cart', path: '/shop/cart?cart=empty' },
  ],
  groups: { Content: ['views.shop'] },
} satisfies StudioConfig
