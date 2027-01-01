import type { StudioConfig } from 'dev-i18n-studio'
export default {
  appOrigin: 'http://localhost:5174',
  studioPort: 4404,
  messages: 'src/shared/i18n',
  featureCatalogs: { shop: 'src/shared/shop', common: 'src/shared/common' },
  languages: { sv: 'Swedish', pl: 'Polish' },
  views: [{ name: 'Checkout', path: '/' }],
  groups: { Checkout: ['shop'], Shared: ['common'] },
} satisfies StudioConfig
