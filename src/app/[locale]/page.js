import { getTranslations, setRequestLocale } from 'next-intl/server';
import StudioShell from '../../components/StudioShell.js';
import ServerPreview from '../../components/ServerPreview.js';
import { readCatalog } from '../../lib/catalog.js';

export const dynamic = 'force-dynamic';

export default async function HomePage({ params }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('Studio');
  const catalog = await readCatalog(locale);

  return (
    <main className="studio">
      <header className="topbar">
        <a className="brand" href={`/${locale}`}>
          <span className="brand-mark">i</span>
          <span>{t('title')}</span>
        </a>
        <div className="topbar-right">
          <span className="status-dot" />
          <span className="connection-label">LOCAL SESSION</span>
          <div className="locale-switch" aria-label="Preview language">
            <a className={locale === 'en' ? 'active' : ''} href="/en">EN</a>
            <a className={locale === 'fr' ? 'active' : ''} href="/fr">FR</a>
          </div>
          <div className="avatar">K</div>
        </div>
      </header>
      <div className="workspace-heading">
        <div>
          <p className="eyebrow">{t('eyebrow')}</p>
          <h1>{t('subtitle')}</h1>
        </div>
        <div className="workspace-meta"><span className="branch-icon">⌘</span> &nbsp;main <span className="meta-divider">/</span> messages/{locale}.json</div>
      </div>
      <StudioShell locale={locale} catalog={catalog} serverPreview={<ServerPreview locale={locale} />}>
        <span className="sr-only">{t('preview')}</span>
      </StudioShell>
    </main>
  );
}
