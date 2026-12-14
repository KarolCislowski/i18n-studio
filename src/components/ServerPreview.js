import { getTranslations } from 'next-intl/server';

export default async function ServerPreview({ locale }) {
  const t = await getTranslations({ locale, namespace: 'Catalog' });

  return (
    <div className="server-preview">
      <div className="shop-logo">FIELD<span>NOTES</span></div>
      <span className="cart-kicker">CHECKOUT / 0 ITEMS</span>
      <h2 data-i18n-key="checkout.empty.title">{t('checkout.empty.title')}</h2>
      <p data-i18n-key="checkout.empty.message">{t('checkout.empty.message')}</p>
      <a className="preview-button" data-i18n-key="checkout.empty.browse">
        {t('checkout.empty.browse')}
      </a>
      <span className="component-badge">SERVER COMPONENT</span>
    </div>
  );
}
