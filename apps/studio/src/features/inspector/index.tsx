import type { SampleProps } from '../../shared/SamplePreview'
import { useState } from 'react'
import { project } from '../../shared/project'
import { locales, languageName } from '../../shared/languages'
import { MousePointerClick, SlidersHorizontal } from 'lucide-react'
import TranslationEditor from '../translation-editor'
import './inspector.css'
import { diagnose, readInterpolation, readVariant, resolveGroup } from '@i18n-studio/core'
import type { Selection } from './selection'
export { isSelection, type Selection } from './selection'

const groups = project.groups

export type InspectorSelection = Selection & { editRequest?: { locale: string } }
type EntryProps = SampleProps & {
  onAdd: (key: string, locale: string) => void
  selection: InspectorSelection
  onCatalogValue: (entry: Pick<Selection, 'key' | 'locale'>, value: string) => void
}

export default function Inspector({
  onAdd,
  hidden,
  onPart,
  showSample,
  selection,
  onCatalogValue,
}: Omit<EntryProps, 'selection'> & {
  onPart: (key: string) => void
  hidden: boolean
  selection: InspectorSelection | null
}) {
  return (
    <section hidden={hidden} aria-label="Translation inspector">
      <h2>
        <SlidersHorizontal />
        Inspector
      </h2>
      {selection?.parts && (selection.parts.length > 1 || selection.parts[0]?.label !== 'Text') && (
        <div className="element-parts" role="group" aria-label="Element translations">
          {selection.parts.map((part) => (
            <button
              key={JSON.stringify(part)}
              title={part.key}
              aria-pressed={part.key === selection.key}
              onClick={() => onPart(part.key)}
            >
              {part.label}
            </button>
          ))}
        </div>
      )}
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
  const { editRequest } = selection
  const [lastRequest, setLastRequest] = useState(editRequest)
  const [visited, setVisited] = useState([editRequest?.locale ?? selection.locale])
  function edit(next: string) {
    setVisited((previous) => [...previous.filter((code) => code !== next), next])
  }
  if (lastRequest !== editRequest) {
    setLastRequest(editRequest)
    if (editRequest) edit(editRequest.locale)
  }
  const editing = visited.at(-1) ?? selection.locale
  const issues = diagnose(selection.values, locales)
  const canSwitchLanguage =
    Array.isArray(project.richTextTags?.[selection.key]) ||
    !!editRequest ||
    editing !== selection.locale ||
    visited.length > 1 ||
    Object.entries(selection.values).some(
      ([code, text]) =>
        readVariant(text, code) !== null || !!readInterpolation(text)?.variables.length,
    )
  return (
    <>
      <code>{selection.key}</code>
      <dl>
        <dt>Group</dt>
        <dd>{resolveGroup(selection.key, groups) ?? 'Ungrouped'}</dd>
        {canSwitchLanguage ? (
          <>
            <dt>
              <label htmlFor="editing-language">Editing language</label>
            </dt>
            <dd>
              <select
                id="editing-language"
                value={editing}
                onChange={(event) => edit(event.target.value)}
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
        open={
          locales.some((locale) => !Object.hasOwn(selection.values, locale)) || !canSwitchLanguage
        }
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
              active={editing === code}
              reference={
                selection.values[issues.find((issue) => issue.locale === code)?.reference ?? '']
              }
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
