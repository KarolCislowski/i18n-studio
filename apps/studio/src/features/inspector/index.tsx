import type { SampleProps } from '../../shared/SamplePreview'
import { useState } from 'react'
import { project } from '../../shared/project'
import { locales, languageName } from '../../shared/languages'
import { MousePointerClick, SlidersHorizontal } from 'lucide-react'
import TranslationEditor from '../translation-editor'
import './inspector.css'
import { readInterpolation, readPlural, resolveGroup } from '@i18n-studio/core'
import type { Selection } from './selection'
export { isSelection, type Selection } from './selection'

const groups = project.groups

type EntryProps = SampleProps & {
  onAdd: (key: string, locale: string) => void
  selection: Selection
  onCatalogValue: (entry: Pick<Selection, 'key' | 'locale'>, value: string) => void
}

export default function Inspector({
  onAdd,
  hidden,
  showSample,
  selection,
  onCatalogValue,
}: Omit<EntryProps, 'selection'> & { hidden: boolean; selection: Selection | null }) {
  return (
    <section hidden={hidden} aria-label="Translation inspector">
      <h2>
        <SlidersHorizontal />
        Inspector
      </h2>
      {selection ? (
        <SelectedEntry
          key={JSON.stringify([selection.key, selection.locale])}
          selection={selection}
          showSample={showSample}
          onAdd={onAdd}
          onCatalogValue={onCatalogValue}
        />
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

function SelectedEntry({ showSample, selection, onCatalogValue, onAdd }: EntryProps) {
  const [visited, setVisited] = useState([selection.locale])
  const editing = visited.at(-1) ?? selection.locale
  const hasVariables =
    visited.length > 1 ||
    Object.entries(selection.values).some(
      ([code, text]) =>
        readPlural(text, code) !== null || !!readInterpolation(text)?.variables.length,
    )
  return (
    <>
      <code>{selection.key}</code>
      <dl>
        <dt>Group</dt>
        <dd>{resolveGroup(selection.key, groups) ?? 'Ungrouped'}</dd>
        {hasVariables ? (
          <>
            <dt>
              <label htmlFor="editing-language">Editing language</label>
            </dt>
            <dd>
              <select
                id="editing-language"
                value={editing}
                onChange={(event) => {
                  const next = event.target.value
                  setVisited((previous) => [...previous.filter((code) => code !== next), next])
                }}
              >
                {locales.map((code) => (
                  <option key={code} value={code}>
                    {languageName(code)}
                  </option>
                ))}
              </select>
            </dd>
          </>
        ) : (
          <>
            <dt>Locale</dt>
            <dd>{editing}</dd>
          </>
        )}
        <dt>Source</dt>
        <dd>{editing}.json</dd>
      </dl>
      <details
        open={locales.some((locale) => !Object.hasOwn(selection.values, locale)) || !hasVariables}
      >
        <summary>Catalog values</summary>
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
      </details>

      {locales
        .filter((code) => visited.includes(code) && Object.hasOwn(selection.values, code))
        .map((code) => (
          <div key={code} hidden={editing !== code}>
            <TranslationEditor
              locale={code}
              showSample={editing === code && code === selection.locale ? showSample : undefined}
              messageKey={selection.key}
              onCatalogValue={(value) =>
                onCatalogValue({ key: selection.key, locale: code }, value)
              }
            />
          </div>
        ))}
    </>
  )
}
