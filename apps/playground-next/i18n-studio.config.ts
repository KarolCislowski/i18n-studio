import type { StudioConfig } from 'dev-i18n-studio'
export default {
  appOrigin: 'http://localhost:3000',
  studioPort: 4400,
  messages: 'src/shared/i18n',
  languages: { sv: 'Swedish', pl: 'Polish' },
  views: [
    { name: 'Checkout', path: '/checkout' },
    { name: 'Empty cart', path: '/checkout?cart=empty' },
    { name: 'Coffee shop', path: '/shop' },
    { name: 'Product details', path: '/shop/duna' },
    { name: 'Shopping cart', path: '/shop/cart' },
  ],
  richTextTags: { 'views.checkout.offer': ['link', 'strong'] },
  groups: { 'Shared UI': ['ui.common'], 'View UI': ['ui.checkout'], Content: ['views'] },
} satisfies StudioConfig
