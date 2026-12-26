import { RightDock, useDock } from '../features/workspace-docking'
import AgentReview from '../features/agent-review'
import { MediaInspector } from '../features/media-inspector'
import MediaLibrary from '../features/media-library'
import type { Candidate } from '../shared/candidate'
import { ActivityProvider, ActivityDialog, useActivity, useRecent } from '../features/activity'
import Help from '../features/help'
import CommandPalette from '../features/command-palette'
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
import { Activity, Images, Star, Table2, Languages, MousePointer2 } from 'lucide-react'
import LanguagePreview from '../features/language-preview'
import ViewCatalog from '../features/view-catalog'
import Inspector from '../features/inspector'
import { Preview, usePreview } from '../features/preview'

export default function Workspace() {
  const explorer = useExplorer()
  const layout = useLayout(catalogOnly)
  const { left, right } = layout
  const scope = project.activity?.scope ?? 'local'
  const dock = useDock(scope, () => {
    if (!right) layout.update({ right: true })
  })
  const showInspector = () => dock.select('inspector')
  const activity = useActivity(project, catalogOnly, explorer.rows, explorer.ready)
  const preview = usePreview(
    explorer.addStatic,
    explorer.excluded,
    showInspector,
    activity.initialView,
    activity.state.language,
  )
  useRecent(activity, preview.route, preview.selection?.key)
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
  const [repeated, setRepeated] = useState<{
    text: string
    choose?: ((candidate: Candidate) => void) | undefined
  }>()
  function findRepeated(text: string, choose?: (candidate: Candidate) => void) {
    setRepeated({ text, choose })
  }
  const [tool, setTool] = useState<'activity' | 'table' | 'health' | null>(null)
  const openActivity = () => setTool('activity')
  const openTable = () => setTool('table')
  const openMedia = dock.showMedia
  const openHealth = () => setTool('health')
  const addKey = () => explorer.setDialog({ key: '', locale })
  const openView = (path: string) => preview.open(false, path)
  const repeat = () => findRepeated('')
  const inspect = () => preview.send({ type: 'i18n:inspect', active: !preview.active })
  const views = catalogOnly ? [] : project.views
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
        <Help />
        <CommandPalette
          views={views}
          rows={explorer.rows}
          openView={openView}
          edit={edit}
          actions={[
            { label: 'Add key', run: addKey },
            { label: 'Favorites and recent activity', run: openActivity },
            { label: 'Translation table', run: openTable },
            { label: 'Project health', run: openHealth },
            {
              label: layout.compact ? 'Disable compact mode' : 'Enable compact mode',
              run: () => layout.update({ compact: !layout.compact }),
            },
            ...(!catalogOnly
              ? [
                  { label: 'Find repeated text', run: repeat },
                  { label: 'Media Library', run: openMedia },
                ]
              : []),
            ...(preview.language
              ? [
                  {
                    label: preview.active ? 'Stop inspecting' : 'Inspect translations',
                    run: inspect,
                  },
                ]
              : []),
            ...(preview.canCompare
              ? [
                  {
                    label: preview.comparing ? 'Stop comparing languages' : 'Compare languages',
                    run: preview.toggleComparison,
                  },
                ]
              : []),
          ]}
        />
        <LayoutMenu layout={layout} catalogOnly={catalogOnly} />
        <ThemePicker />
        <FormatPlayground />
        {preview.language && !preview.comparing && (
          <LanguagePreview
            state={preview.language}
            onChange={(mode) => {
              activity.language(mode)
              preview.send({ type: 'i18n:preview', mode })
            }}
          />
        )}
        {!catalogOnly && (
          <button
            className="inspect"
            aria-label="Inspect translations"
            aria-pressed={preview.active}
            disabled={!preview.language}
            onClick={inspect}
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
          <ActivityProvider value={activity}>
            <ViewCatalog current={preview.route} views={views} onOpen={openView}>
              <button className="view" onClick={openActivity}>
                <Star />
                Favorites and recent activity
              </button>
              {!catalogOnly && (
                <button className="view" type="button" onClick={repeat}>
                  Find repeated text
                </button>
              )}
              <button className="view" onClick={openTable}>
                <Table2 />
                Translation table
              </button>
              {!catalogOnly && (
                <button className="view" onClick={openMedia}>
                  <Images />
                  Media Library
                </button>
              )}
              <button className="view" onClick={openHealth}>
                <Activity />
                Project health
              </button>
              <AgentReview
                changed={() => {
                  explorer.refresh()
                  preview.filesChanged()
                }}
              />
              <WorkspaceSettings
                projectScope={project.activity?.scope}
                locales={locales}
                allowMedia={!catalogOnly}
              />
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
                onAdd={addKey}
                onSelect={edit}
              />
            </ViewCatalog>
          </ActivityProvider>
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
        <RightDock
          dock={dock}
          visible={right}
          inspector={
            <Inspector
              media={
                preview.media && (
                  <MediaInspector
                    key={JSON.stringify(preview.media)}
                    target={preview.media}
                    openLibrary={openMedia}
                    changed={preview.filesChanged}
                    onPart={(key) => preview.send({ type: 'i18n:focus', key })}
                    create={(text, locale) => explorer.addStatic({ text }, locale)}
                    onKey={(key, locale) => {
                      const row = explorer.rows.find((item) => item.key === key)
                      if (row) edit(row, locale)
                      else explorer.setDialog({ key, locale })
                    }}
                  />
                )
              }
              hidden={!right}
              selection={preview.selection}
              onDraft={({ key, locale }) => {
                const row = explorer.rows.find((item) => item.key === key)
                preview.selectKey(key, row?.values ?? {}, locale)
              }}
              onPart={(key) => preview.send({ type: 'i18n:focus', key })}
              showSample={right && dock.active === 'inspector' ? preview.showSample : undefined}
              onAdd={(key, locale) => explorer.setDialog({ key, locale })}
              onSaved={activity.saved}
              onCatalogValue={(entry, value) => {
                preview.updateValue(entry, value)
                explorer.update(entry, value)
              }}
            />
          }
        >
          {' '}
          {dock.request > 0 && (
            <MediaLibrary
              scope={scope}
              request={dock.request}
              locales={locales}
              close={dock.close}
              changed={() => preview.filesChanged()}
            />
          )}
        </RightDock>{' '}
      </div>
      {tool === 'activity' && (
        <ActivityDialog
          activity={activity}
          edit={edit}
          openView={openView}
          close={() => setTool(null)}
          clear={() => {
            activity.clear()
            preview.clearHistory()
          }}
        />
      )}
      {tool === 'table' && (
        <TranslationTable
          close={() => setTool(null)}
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
      )}
      {tool === 'health' && (
        <ProjectHealth
          close={() => setTool(null)}
          preview={preview.language && !preview.comparing ? visibleSources : undefined}
          locale={locale}
          edit={edit}
          add={(candidate) => explorer.addStatic(candidate, locale)}
          exclude={explorer.exclude}
          repeat={findRepeated}
        />
      )}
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
            activity.saved(entry.key)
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
          initial={repeated.text}
          onChoose={(candidate) => {
            setRepeated(undefined)
            if (repeated.choose) repeated.choose(candidate)
            else
              explorer.setDialog({ key: '', locale: explorer.dialog?.locale ?? locale, candidate })
          }}
          visible={visibleSources.occurrences}
          locate={(occurrence) => preview.send({ type: 'i18n:locate', occurrence })}
          onClose={() => setRepeated(undefined)}
          onSaved={() => {
            explorer.setDialog(null)
            explorer.refresh()
          }}
        />
      )}
    </>
  )
}
