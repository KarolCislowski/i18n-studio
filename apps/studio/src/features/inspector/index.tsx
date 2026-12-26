import { DockContext } from '../workspace-docking'
import { ExternalLink } from 'lucide-react'
import { useContext, type ReactNode } from 'react'
import { fallbackChain, messageOrigin } from '../../shared/fallbacks'
import type { SampleProps } from '../../shared/SamplePreview'
import { useEditors, type EditorId } from './useEditors'
import { catalogOnly, project } from '../../shared/project'
import { locales, languageName } from '../../shared/languages'
import { MousePointerClick, SlidersHorizontal } from 'lucide-react'
import TranslationEditor, { useSaveHistory } from '../translation-editor'
import './inspector.css'
import { diagnose, readInterpolation, readVariant, resolveGroup } from '@i18n-studio/core'
import type { Selection, InspectorSelection } from './selection'
export { isSelection, type Selection } from './selection'

const groups = project.groups

export type { InspectorSelection } from './selection'
type EntryProps = SampleProps & {
  onAdd: (key: string, locale: string) => void
  selection: InspectorSelection
  onSaved: (key: string) => void
  onCatalogValue: (entry: Pick<Selection, 'key' | 'locale'>, value: string) => void
}

export default function Inspector({
  media,
  onAdd,
  hidden,
  onPart,
  onDraft,
  showSample,
  selection,
  onSaved,
  onCatalogValue,
}: Omit<EntryProps, 'selection'> & {
  media: ReactNode
  onDraft: (id: EditorId) => void
  onPart: (key: string) => void
  hidden: boolean
  selection: InspectorSelection | null
}) {
  const { editors, drafts, editing, unsaved, edit, markDirty } = useEditors(selection)
  const dock = useContext(DockContext)
  const historyFor = useSaveHistory()
  const issues = selection ? diagnose(selection.values, locales) : []
  return (
    <section className="translation-inspector" hidden={hidden} aria-label="Translation inspector">
      {dock?.docked && (
        <h2>
          <SlidersHorizontal />
          Inspector
          <button
            className="detach-inspector"
            title="Detach Inspector"
            aria-label="Detach Inspector"
            onClick={dock.detach}
          >
            <ExternalLink />
          </button>
        </h2>
      )}
      {drafts.length > 0 && (
        <details className="drafts">
          <summary>Drafts ({drafts.length})</summary>
          {drafts.map((id) => (
            <button
              key={JSON.stringify(id)}
              onClick={(event) => {
                const list = event.currentTarget.closest('details')
                if (list) list.open = false
                onDraft(id)
              }}
            >
              {id.key} · {languageName(id.locale)}
            </button>
          ))}
        </details>
      )}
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
          selection={selection}
          onAdd={onAdd}
          editing={editing}
          edit={edit}
          unsaved={unsaved}
        />
      ) : (
        (media ?? (
          <div className="empty">
            <MousePointerClick />
            <strong>Select a translation</strong>
            <p>
              {catalogOnly
                ? 'Choose a key or add a new translation.'
                : 'Choose a key on the left or turn on Inspect and click a label in the preview.'}
            </p>
          </div>
        ))
      )}
      {editors.map((id) => {
        const { key, locale } = id
        const active = key === selection?.key && locale === editing
        const reference =
          key === selection?.key
            ? selection.values[issues.find((issue) => issue.locale === locale)?.reference ?? '']
            : undefined
        return (
          <div key={JSON.stringify(id)} hidden={!active}>
            <TranslationEditor
              saves={historyFor(locale, key)}
              active={active}
              onDirtyChange={(changed) => markDirty(id, changed)}
              reference={reference}
              locale={locale}
              showSample={active && locale === selection?.locale ? showSample : undefined}
              messageKey={key}
              onSaved={() => onSaved(key)}
              onCatalogValue={(value) => onCatalogValue(id, value)}
            />
          </div>
        )
      })}
    </section>
  )
}

function SelectedEntry({
  selection,
  onAdd,
  editing,
  edit,
  unsaved,
}: Pick<EntryProps, 'selection' | 'onAdd'> & {
  editing: string
  edit: (locale: string) => void
  unsaved: string[]
}) {
  const origin = messageOrigin(selection.locale, project.fallbacks ?? {}, selection.values)
  const chain = fallbackChain(selection.locale, project.fallbacks ?? {})
  const structured =
    Array.isArray(project.richTextTags?.[selection.key]) ||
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
        {chain.length > 1 && (
          <>
            <dt>Preview source</dt>
            <dd className="preview-source">
              {!origin
                ? 'No translation found'
                : origin === selection.locale
                  ? 'Direct · ' + origin
                  : 'Fallback from ' + origin}
              <small>
                {chain.slice(0, origin ? chain.indexOf(origin) + 1 : chain.length).join(' → ')}
              </small>
            </dd>
          </>
        )}
        <dt>Editing file</dt>
        <dd>{editing}.json</dd>
      </dl>
      {unsaved.length > 0 && (
        <p className="unsaved-languages" aria-live="polite">
          Unsaved changes in {unsaved.map(languageName).join(', ')}
        </p>
      )}
      <details
        open={locales.some((locale) => !Object.hasOwn(selection.values, locale)) || !structured}
      >
        <summary>Catalog values</summary>
        <dl>
          {locales.map((locale) => (
            <div key={locale}>
              <dt className="catalog-locale">{locale}</dt>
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
    </>
  )
}
