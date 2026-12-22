import { LayoutMenu, Splitter, useLayout } from '../features/workspace-layout'
import ThemePicker from '../shared/ThemePicker'
import WorkspaceSettings from '../features/workspace-settings'
import ProjectHealth from '../features/project-health'
import type { CatalogRow } from '../shared/catalog'
import { FileHistory } from '../features/file-review'
import TranslationTable from '../features/translation-table'
import KeyUsage, { UsageDialog } from '../features/key-usage'
import { RepeatedDialog } from '../features/repeated-copy'
import FormatPlayground from '../features/format-playground'
import { project, catalogOnly } from '../shared/project'
import { locales } from '../shared/languages'
import TranslationExplorer, {
  CreateDialog,
  HardcodedText,
  useExplorer,
} from '../features/translation-explorer'
import { useMemo, useState } from 'react'
import { Languages, MousePointer2 } from 'lucide-react'
import LanguagePreview from '../features/language-preview'
import ViewCatalog from '../features/view-catalog'
import Inspector from '../features/inspector'
import { Preview, usePreview } from '../features/preview'

export default function Workspace() {
  const explorer = useExplorer()
  const layout = useLayout(catalogOnly)
  const { left, right } = layout
  const showInspector = () => {
    if (!right) layout.update({ right: true })
  }
  const preview = usePreview(explorer.addStatic, explorer.excluded, showInspector)
  const visibleSources = useMemo(
    () => ({
      keys: preview.keys,
      occurrences: new Set(
        preview.texts.flatMap((item) =>
          item.location?.occurrence ? [item.location.occurrence] : [],
        ),
      ),
    }),
    [preview.keys, preview.texts],
  )
  const locale =
    preview.language?.mode === 'profile'
      ? preview.language.profileLocale
      : (preview.language?.mode ?? locales[0] ?? '')
  const [repeated, findRepeated] = useState<string>()
  function edit(row: CatalogRow, editing?: string) {
    if (editing && !Object.hasOwn(row.values, editing)) {
      explorer.setDialog({ key: row.key, locale: editing })
      return
    }
    showInspector()
    preview.selectKey(row.key, row.values, editing)
  }
  return (
    <>
      <header>
        <h1>
          <span>
            <Languages />
          </span>
          i18n Studio
        </h1>
        {catalogOnly ? (
          <a href="/">Back to setup</a>
        ) : (
          <div className="connection" data-ready={Boolean(preview.language)}>
            {preview.language ? 'Connected' : 'Connecting'}
          </div>
        )}
        <LayoutMenu layout={layout} catalogOnly={catalogOnly} />
        <ThemePicker />
        <FormatPlayground />
        {preview.language && !preview.comparing && (
          <LanguagePreview
            state={preview.language}
            onChange={(mode) => preview.send({ type: 'i18n:preview', mode })}
          />
        )}
        {!catalogOnly && (
          <button
            className="inspect"
            aria-label="Inspect translations"
            aria-pressed={preview.active}
            disabled={!preview.language}
            onClick={() => preview.send({ type: 'i18n:inspect', active: !preview.active })}
          >
            <MousePointer2 />
            Inspect
          </button>
        )}
      </header>
      <div
        style={layout.style}
        data-compact={layout.compact}
        className={catalogOnly ? 'workspace catalog-workspace' : 'workspace'}
      >
        {left && (
          <ViewCatalog
            current={preview.route}
            views={catalogOnly ? [] : project.views}
            onOpen={(path) => preview.open(false, path)}
          >
            {!catalogOnly && (
              <button className="view" type="button" onClick={() => findRepeated('')}>
                Find repeated text
              </button>
            )}
            <TranslationTable
              changed={() => {
                explorer.refresh()
                preview.filesChanged()
              }}
              edit={edit}
              sources={
                catalogOnly
                  ? undefined
                  : (key, close, changed) => (
                      <UsageDialog
                        initialKey={key}
                        close={close}
                        saved={(name, mergedInto) => {
                          changed()
                          explorer.refresh()
                          preview.keyChanged(name, mergedInto)
                        }}
                      />
                    )
              }
            />
            <ProjectHealth
              preview={preview.language && !preview.comparing ? visibleSources : undefined}
              locale={locale}
              edit={edit}
              add={(candidate) => explorer.addStatic(candidate, locale)}
              exclude={explorer.exclude}
              repeat={findRepeated}
            />
            <WorkspaceSettings locales={locales} />
            <FileHistory
              changed={() => {
                explorer.refresh()
                preview.filesChanged()
              }}
            />
            {!catalogOnly && (
              <KeyUsage
                saved={(key, mergedInto) => {
                  explorer.refresh()
                  preview.keyChanged(key, mergedInto)
                }}
              />
            )}
            {!catalogOnly && (
              <HardcodedText
                texts={preview.texts}
                excluded={explorer.excluded}
                onRestore={explorer.restore}
                error={explorer.exclusionError}
                onAdd={(text) => explorer.addStatic(text, locale)}
              />
            )}
            <TranslationExplorer
              rows={explorer.rows}
              visible={preview.keys}
              selected={preview.selection?.key}
              error={explorer.error}
              onRefresh={explorer.refresh}
              onAdd={() => explorer.setDialog({ key: '', locale })}
              onSelect={edit}
            />
          </ViewCatalog>
        )}
        {left && <Splitter panel={layout.catalog} />}
        {!catalogOnly && (
          <Preview
            preview={preview}
            left={left}
            right={right}
            toggleLeft={() => layout.update({ left: !left })}
            toggleRight={() => layout.update({ right: !right })}
          />
        )}
        {right && !catalogOnly && <Splitter panel={layout.inspector} />}
        <Inspector
          hidden={!right}
          selection={preview.selection}
          onDraft={({ key, locale }) => {
            const row = explorer.rows.find((item) => item.key === key)
            preview.selectKey(key, row?.values ?? {}, locale)
          }}
          onPart={(key) => preview.send({ type: 'i18n:focus', key })}
          showSample={right ? preview.showSample : undefined}
          onAdd={(key, locale) => explorer.setDialog({ key, locale })}
          onCatalogValue={(entry, value) => {
            preview.updateValue(entry, value)
            explorer.update(entry, value)
          }}
        />
      </div>
      {explorer.dialog && (
        <CreateDialog
          withPreviewMessage={preview.withPreviewMessage}
          key={explorer.dialog.candidate?.location?.occurrence}
          initial={explorer.dialog}
          visible={preview.keys}
          view={project.views.find((view) => view.path === preview.route)?.name}
          onFindRepeated={findRepeated}
          onExclude={(id) => explorer.exclude(id, true)}
          rows={explorer.rows}
          onCancel={() => explorer.setDialog(null)}
          onCreated={(entry) => {
            const row = explorer.rows.find((item) => item.key === entry.key)
            explorer.merge(entry)
            explorer.setDialog(null)
            showInspector()
            preview.selectKey(entry.key, { ...row?.values, ...entry.values })
          }}
        />
      )}
      {repeated !== undefined && (
        <RepeatedDialog
          withPreviewMessage={preview.withPreviewMessage}
          initial={repeated}
          onChoose={(candidate) => {
            findRepeated(undefined)
            explorer.setDialog({ key: '', locale: explorer.dialog?.locale ?? locale, candidate })
          }}
          visible={visibleSources.occurrences}
          locate={(occurrence) => preview.send({ type: 'i18n:locate', occurrence })}
          onClose={() => findRepeated(undefined)}
          onSaved={() => {
            explorer.setDialog(null)
            explorer.refresh()
          }}
        />
      )}
    </>
  )
}
