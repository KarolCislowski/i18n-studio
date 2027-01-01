import { useEffect, useState } from 'react'
import './checkout.css'
import { Trans, useTranslation } from 'react-i18next'
import { choose } from '../../shared/i18n'
export function Checkout({ preview = false }: { preview?: boolean }) {
  const [paid, setPaid] = useState(false)
  const { t: label, i18n } = useTranslation('shop', { keyPrefix: 'checkout' })
  useEffect(() => {
    document.documentElement.lang = i18n.language
  }, [i18n.language])
  return (
    <main>
      <header>
        <strong translate="no">NORD</strong>
        <nav translate="no">
          <button
            disabled={preview}
            aria-pressed={i18n.language === 'sv'}
            onClick={() => choose('sv')}
          >
            Svenska
          </button>
          <button
            disabled={preview}
            aria-pressed={i18n.language === 'pl'}
            onClick={() => choose('pl')}
          >
            Polski
          </button>
        </nav>
      </header>
      <h1>{label('title')}</h1>
      <section>
        <span>{label('product')}</span>
        <strong>249 SEK</strong>
      </section>
      <p>
        <Trans ns="common" i18nKey="shipping" />
      </p>
      {paid ? (
        <p role="status">{label('done')}</p>
      ) : (
        <button className="pay" type="button" onClick={() => setPaid(true)}>
          {label('pay')}
        </button>
      )}
    </main>
  )
}
