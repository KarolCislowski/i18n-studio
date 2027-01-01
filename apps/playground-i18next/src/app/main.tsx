import { createRoot } from 'react-dom/client'
import { I18nextProvider } from 'react-i18next'
import { i18n } from '../shared/i18n'
import { Checkout } from '../features/checkout'

const Preview =
  import.meta.env.DEV && import.meta.env.I18N_STUDIO_ORIGIN && window.parent !== window
    ? (await import('../shared/i18n/Preview')).Preview
    : null

createRoot(document.getElementById('root')!).render(
  Preview ? (
    <Preview>
      <Checkout preview />
    </Preview>
  ) : (
    <I18nextProvider i18n={i18n}>
      <Checkout />
    </I18nextProvider>
  ),
)
