import { locales, languageName } from '../../shared/languages'
import { MousePointerClick, SlidersHorizontal } from 'lucide-react'
import TranslationEditor from '../translation-editor'
import { resolveGroup } from '@i18n-studio/core'
import type { Selection } from './selection'
export { isSelection, type Selection } from './selection'

const groups = { 'Shared UI': ['ui.common'], 'View UI': ['ui.checkout'], Content: ['views'] }

export default function Inspector({
  onAdd,
  hidden,
  selection,
  onCatalogValue,
}: {
  onAdd: (key: string, locale: string) => void
  hidden: boolean
  selection: Selection | null
  onCatalogValue: (selection: Selection, value: string) => void
}) {
  return (
    <section hidden={hidden} aria-label="Translation inspector">
      <h2>
        <SlidersHorizontal />
        Inspector
      </h2>
      {selection ? (
        <>
          <code>{selection.key}</code>
          <dl>
            <dt>Group</dt>
            <dd>{resolveGroup(selection.key, groups) ?? 'Ungrouped'}</dd>
            <dt>Locale</dt>
            <dd>{selection.locale}</dd>
            <dt>Source</dt>
            <dd>{selection.locale}.json</dd>
          </dl>
          <h3>Catalog values</h3>
          <dl>
            {locales.map((locale) => (
              <div key={locale}>
                <dt>{locale.toUpperCase()}</dt>
                <dd lang={locale}>
                  {Object.hasOwn(selection.values, locale) ? (
                    selection.values[locale]
                  ) : (
                    <button className="missing-action" onClick={() => onAdd(selection.key, locale)}>
                      Add {languageName(locale)} translation
                    </button>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {Object.hasOwn(selection.values, selection.locale) && (
            <TranslationEditor
              key={JSON.stringify([selection.locale, selection.key])}
              locale={selection.locale}
              messageKey={selection.key}
              onCatalogValue={(value) => onCatalogValue(selection, value)}
            />
          )}
        </>
      ) : (
        <div className="empty">
          <MousePointerClick />
          <strong>Select a translation</strong>
          <p>Choose a key on the left or turn on Inspect and click a label in the preview.</p>
        </div>
      )}
    </section>
  )
}
