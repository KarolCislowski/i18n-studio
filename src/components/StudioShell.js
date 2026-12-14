'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { validateTranslation } from '../lib/message-validation.js';

const views = [
  { id: 'empty', group: 'checkout', label: 'emptyCart', icon: '○' },
  { id: 'filled', group: 'checkout', label: 'filledCart', icon: '▤' },
  { id: 'product', group: 'product', label: 'productPage', icon: '◇' },
];

const groups = [
  { name: 'sharedGroup', namespace: 'shared' },
  { name: 'checkoutGroup', namespace: 'checkout' },
  { name: 'productGroup', namespace: 'product' },
];

function flattenMessages(messages, prefix = '', entries = []) {
  for (const [key, value] of Object.entries(messages)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') entries.push([fullKey, value]);
    else flattenMessages(value, fullKey, entries);
  }
  return entries;
}

export default function StudioShell({ locale, catalog, serverPreview }) {
  const t = useTranslations('Studio');
  const router = useRouter();
  const [activeView, setActiveView] = useState('empty');
  const [selectedKey, setSelectedKey] = useState('');
  const [draft, setDraft] = useState('');
  const [saveState, setSaveState] = useState('');
  const [addingKey, setAddingKey] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newValue, setNewValue] = useState('');
  const [catalogState, setCatalogState] = useState(catalog);

  const entries = useMemo(
    () => flattenMessages(catalogState.Catalog),
    [catalogState],
  );
  const selectedValue = selectedKey
    ? entries.find(([key]) => key === selectedKey)?.[1] ?? ''
    : '';
  const validationError = selectedKey ? validateTranslation(selectedKey, draft) : null;

  function chooseKey(key) {
    setSelectedKey(key);
    setDraft(entries.find(([entryKey]) => entryKey === key)?.[1] ?? '');
    setSaveState('');
  }

  function inspectClick(event) {
    const target = event.target.closest('[data-i18n-key]');
    if (target?.dataset.i18nKey) chooseKey(target.dataset.i18nKey);
  }

  async function saveTranslation(key, value) {
    const error = validateTranslation(key, value);
    if (error) {
      setSaveState('invalid');
      return;
    }
    setSaveState('saving');
    const response = await fetch('/api/translations', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale, key, value }),
    });
    const result = await response.json();
    if (!response.ok) {
      setSaveState('invalid');
      return;
    }

    const updated = structuredClone(catalogState);
    const keys = key.split('.');
    let node = updated.Catalog;
    for (const part of keys.slice(0, -1)) node = node[part] ??= {};
    node[keys.at(-1)] = value;
    setCatalogState(updated);
    setSelectedKey(key);
    setDraft(value);
    setSaveState(result.ok ? 'saved' : 'invalid');
    router.refresh();
  }

  function addKey(event) {
    event.preventDefault();
    if (validateTranslation(newKey, newValue)) return;
    saveTranslation(newKey, newValue);
    setAddingKey(false);
    setNewKey('');
    setNewValue('');
  }

  function marked(key, text, className = '') {
    return (
      <span
        className={`inspectable ${selectedKey === key ? 'selected' : ''} ${className}`}
        data-i18n-key={key}
        key={key}
      >
        {text}
      </span>
    );
  }

  function clientPreview() {
    const message = (key) => entries.find(([entryKey]) => entryKey === key)?.[1] ?? '';

    if (activeView === 'filled') {
      return (
        <div className="client-preview checkout-preview">
          <div className="shop-logo">FIELD<span>NOTES</span></div>
          <span className="cart-kicker">{t('cartLabel')} / 1 ITEM</span>
          <h2>{marked('checkout.filled.title', message('checkout.filled.title'))}</h2>
          <div className="cart-item">
            <div className="item-art">FN</div>
            <div>{marked('checkout.filled.item', message('checkout.filled.item'))}</div>
            <strong>$28.00</strong>
          </div>
          <div className="total-row"><span>{marked('checkout.filled.total', message('checkout.filled.total'))}</span><strong>$28.00</strong></div>
          <button className="preview-button" data-i18n-key="shared.checkout">{message('shared.checkout')}</button>
          <span className="component-badge">CLIENT COMPONENT</span>
        </div>
      );
    }

    if (activeView === 'product') {
      return (
        <div className="client-preview product-preview">
          <div className="product-art"><span>FIELD NOTES</span><strong>daily<br />carry</strong><small>NO. 04 / CANVAS</small></div>
          <div className="product-copy">
            <span className="cart-kicker">{t('productLabel')}</span>
            <h2>{marked('product.title', message('product.title'))}</h2>
            <p>{marked('product.description', message('product.description'))}</p>
            <span className="review-count">{marked('product.reviews', message('product.reviews').replace('{count, plural, one {# review} other {# reviews}}', '24 reviews').replace('{count, plural, one {# avis} other {# avis}}', '24 avis'))}</span>
            <div className="product-purchase"><strong>{marked('product.price', message('product.price'))}</strong><button className="preview-button" data-i18n-key="shared.checkout">{message('shared.checkout')}</button></div>
          </div>
          <span className="component-badge">CLIENT COMPONENT</span>
        </div>
      );
    }

    return serverPreview;
  }

  return (
    <div className="workbench">
      <aside className="catalog-panel">
        <div className="panel-title"><span className="panel-icon">▦</span><span>{t('views')}</span><span className="count-pill">03</span></div>
        <p className="panel-caption">SAMPLE ROUTES</p>
        <div className="view-list">
          {views.map((view) => (
            <button key={view.id} className={`view-item ${activeView === view.id ? 'active' : ''}`} onClick={() => { setActiveView(view.id); setSelectedKey(''); }}>
              <span className="view-icon">{view.icon}</span><span>{t(view.label)}</span>
              {activeView === view.id && <span className="active-arrow">›</span>}
            </button>
          ))}
        </div>
        <div className="catalog-footer"><span className="folder-icon">▱</span><span>messages/</span><span className="file-count">2 files</span></div>
      </aside>

      <section className="preview-column">
        <div className="preview-toolbar">
          <div className="preview-title"><span className="green-dot" />{t('preview')}<span className="device-pill">↗ &nbsp;Viewport</span></div>
          <div className="route-pill"><span>↗</span> localhost:3000/{activeView === 'product' ? 'products/everyday-tote' : 'checkout'}</div>
          <div className="zoom-controls"><button aria-label="Zoom out">−</button><span>100%</span><button aria-label="Zoom in">+</button></div>
        </div>
        <div className="preview-stage" onClick={inspectClick}>
          <div className="mock-browser">
            <div className="mock-browser-bar"><span className="browser-dots">● ● ●</span><span className="browser-url">store.example.com</span><span>⋯</span></div>
            <div className="mock-page">{clientPreview()}</div>
          </div>
        </div>
        <div className="preview-footer"><span>Click any highlighted text to inspect its translation</span><span><span className="key-hint">⌘</span> + click to edit</span></div>
      </section>

      <aside className="inspector-panel">
        <div className="inspector-heading"><div><span className="panel-icon">⌕</span><span>{t('inspector')}</span></div><button className="more-button" aria-label="More options">···</button></div>
        {selectedKey ? (
          <div className="inspector-content">
            <div className="key-label">TRANSLATION KEY</div>
            <div className="selected-key"><span className="key-icon">T</span><code>{selectedKey}</code></div>
            <div className="source-row"><span>Namespace</span><span className="source-value">{selectedKey.split('.')[0]}</span></div>
            <div className="source-row"><span>Source</span><span className="source-value">messages/{locale}.json</span></div>
            <label className="editor-label" htmlFor="translation">{t('currentValue')}</label>
            <textarea id="translation" value={draft} onChange={(event) => { setDraft(event.target.value); setSaveState(''); }} rows={4} />
            {validationError && <p className="validation-message">{t('invalid')}</p>}
            <div className="icu-hint"><span>✦</span> ICU MessageFormat supported</div>
            <button className="save-button" disabled={Boolean(validationError) || saveState === 'saving' || draft === selectedValue} onClick={() => saveTranslation(selectedKey, draft)}>
              {saveState === 'saving' ? t('saving') : t('save')}<span>↗</span>
            </button>
            {saveState === 'saved' && <p className="saved-message">{t('saved', { locale })}</p>}
          </div>
        ) : (
          <div className="empty-inspector"><span className="inspect-illustration">⌖</span><p>{t('chooseText')}</p></div>
        )}
        <div className="key-browser">
          <div className="key-browser-heading"><span>TRANSLATION KEYS</span><button onClick={() => setAddingKey((value) => !value)} aria-label={t('addKey')}>＋</button></div>
          {addingKey && <form className="add-key-form" onSubmit={addKey}>
            <input aria-label={t('newKey')} placeholder={t('newKey')} value={newKey} onChange={(event) => setNewKey(event.target.value)} />
            <input aria-label={t('currentValue')} placeholder={t('currentValue')} value={newValue} onChange={(event) => setNewValue(event.target.value)} />
            <button type="submit">{t('add')}</button>
          </form>}
          {groups.map((group) => {
            const groupEntries = entries.filter(([key]) => key.startsWith(`${group.namespace}.`));
            if (!groupEntries.length) return null;
            return <div className="key-group" key={group.namespace}>
              <div className="key-group-title">{t(group.name)}<span>{groupEntries.length}</span></div>
              {groupEntries.map(([key]) => <button key={key} className={`key-item ${selectedKey === key ? 'active' : ''}`} onClick={() => chooseKey(key)}><span className="key-item-dot">•</span><code>{key.slice(group.namespace.length + 1)}</code></button>)}
            </div>;
          })}
        </div>
      </aside>
    </div>
  );
}
