import TranslationEditor from '../translation-editor'
import { resolveGroup } from '@i18n-studio/core'
import type { Selection } from './selection'
export { isSelection, type Selection } from './selection'

const groups = { 'Shared UI': ['ui.common'], 'View UI': ['ui.checkout'], Content: ['views'] }

export default function Inspector({
  selection,
  onCatalogValue,
}: {
  selection: Selection | null
  onCatalogValue: (selection: Selection, value: string) => void
}) {
  return (
    <section aria-label="Translation inspector">
      <h2>Translation inspector</h2>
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
            {Object.entries(selection.values).map(([locale, message]) => (
              <div key={locale}>
                <dt>{locale.toUpperCase()}</dt>
                <dd lang={locale}>{message}</dd>
              </div>
            ))}
          </dl>
          <TranslationEditor
            key={JSON.stringify([selection.locale, selection.key])}
            locale={selection.locale}
            messageKey={selection.key}
            onCatalogValue={(value) => onCatalogValue(selection, value)}
          />
        </>
      ) : (
        <p>Open Checkout, turn on “Inspect translations” and select a highlighted label.</p>
      )}
    </section>
  )
}
