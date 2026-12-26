import { RightDock, useDock } from '../features/workspace-docking'
import AgentReview from '../features/agent-review'
import { MediaInspector } from '../features/media-inspector'
import MediaLibrary from '../features/media-library'
import type { Candidate } from '../shared/candidate'
import { ActivityProvider, ActivityDialog, useActivity, useRecent } from '../features/activity'
import { HelpButton, HelpDialog, useHelp } from '../features/help'
import CommandPalette from '../features/command-palette'
import { LayoutMenu, Splitter, useLayout } from '../features/workspace-layout'
import ThemePicker from '../shared/ThemePicker'
import { SettingsDialog } from '../features/workspace-settings'
import ProjectHealth from '../features/project-health'
import type { CatalogRow } from '../shared/catalog'
import { FileHistory, HistoryDialog } from '../features/file-review'
import TranslationTable from '../features/translation-table'
import { UsageDialog } from '../features/key-usage'
import { RepeatedDialog } from '../features/repeated-copy'
import { RegionalDialog } from '../features/locale-simulator'
import { ToolDialog } from '../features/workspace-windows'
import FormatPlayground, { PlaygroundDialog } from '../features/format-playground'
import { project, catalogOnly } from '../shared/project'
import { locales } from '../shared/languages'
import TranslationExplorer, {
  CreateDialog,
  HardcodedText,
  useExplorer,
} from '../features/translation-explorer'
import { useMemo, useState } from 'react'
import {
  Settings,
  Activity,
  ListChecks,
  Images,
  Star,
  Table2,
  Languages,
  MousePointer2,
} from 'lucide-react'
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
  const showInspector = () => dock.show('inspector')
  const detached = !dock.tabs.includes('inspector')
  const changed = () => {
    explorer.refresh()
    preview.filesChanged()
  }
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
  const help = useHelp()
  const openActivity = () => dock.show('activity')
  const openTable = () => dock.show('table')
  const openMedia = () => dock.show('media')
  const openHealth = () => dock.show('health')
  const addKey = () => explorer.setDialog({ key: '', locale })
  const openView = (path: string) => preview.open(false, path)
  const repeat = () => dock.show('repeated')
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
        <HelpButton help={help} open={() => dock.show('help')} />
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
        <LayoutMenu
          layout={layout}
          catalogOnly={catalogOnly}
          dock={dock}
          pinned={preview.pinned}
          pin={preview.pin}
          canPin={!!(preview.selection || preview.media)}
        />
        {layout.peeking && <button onClick={layout.endPeek}>End peek</button>}
        {preview.pinned && <button onClick={() => preview.pin(false)}>Unpin inspection</button>}
        <ThemePicker />
        <FormatPlayground open={() => dock.show('formats')} />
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
        data-peek={layout.peeking}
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
              <button className="view" onClick={() => dock.show('review')}>
                <ListChecks /> Agent Review
              </button>{' '}
              <button className="view" onClick={() => dock.show('settings')}>
                <Settings size={16} /> Settings
              </button>
              <FileHistory
                active={dock.request('history') > 0}
                open={() => dock.show('history')}
                changed={changed}
              />
              {!catalogOnly && (
                <button className="view" onClick={() => dock.show('usage')}>
                  Key usage
                </button>
              )}{' '}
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
            openLocale={() => dock.show('locale')}
            preview={preview}
            left={left}
            right={right && !!dock.tabs.length}
            toggleLeft={() => layout.update({ left: !left })}
            toggleRight={() =>
              dock.tabs.length ? layout.update({ right: !right }) : dock.attach('inspector')
            }
          />
        )}
        {right && dock.tabs.length > 0 && !catalogOnly && <Splitter panel={layout.inspector} />}
        <RightDock
          dock={dock}
          visible={right}
          panels={{
            inspector: (
              <ToolDialog
                title="Inspector"
                width={420}
                className="inspector-window"
                close={() => dock.attach('inspector')}
              >
                <Inspector
                  media={
                    preview.media && (
                      <MediaInspector
                        key={JSON.stringify(preview.media)}
                        target={preview.media}
                        openLibrary={openMedia}
                        changed={preview.filesChanged}
                        onPart={preview.focusPart}
                        create={(text, locale) => explorer.addStatic({ text }, locale)}
                        onKey={(key, locale) => {
                          const row = explorer.rows.find((item) => item.key === key)
                          if (row) edit(row, locale)
                          else explorer.setDialog({ key, locale })
                        }}
                      />
                    )
                  }
                  hidden={!right && !detached}
                  selection={preview.selection}
                  onDraft={({ key, locale }) => {
                    const row = explorer.rows.find((item) => item.key === key)
                    preview.selectKey(key, row?.values ?? {}, locale)
                  }}
                  onPart={preview.focusPart}
                  showSample={
                    detached ||
                    (right && (dock.active === 'inspector' || dock.lower === 'inspector'))
                      ? preview.showSample
                      : undefined
                  }
                  onAdd={(key, locale) => explorer.setDialog({ key, locale })}
                  onSaved={activity.saved}
                  onCatalogValue={(entry, value) => {
                    preview.updateValue(entry, value)
                    explorer.update(entry, value)
                  }}
                />
              </ToolDialog>
            ),
            activity: (
              <ActivityDialog
                activity={activity}
                edit={edit}
                openView={openView}
                close={() => dock.close('activity')}
                clear={() => {
                  activity.clear()
                  preview.clearHistory()
                }}
              />
            ),
            table: (
              <TranslationTable
                close={() => dock.close('table')}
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
            ),
            settings: (
              <SettingsDialog
                projectScope={project.activity?.scope}
                locales={locales}
                allowMedia={!catalogOnly}
                close={() => dock.close('settings')}
              />
            ),
            help: (
              <HelpDialog
                acknowledge={help.acknowledge}
                close={() => {
                  help.acknowledge()
                  dock.close('help')
                }}
              />
            ),
            formats: <PlaygroundDialog onClose={() => dock.close('formats')} />,
            locale: (
              <RegionalDialog
                current={preview.regional}
                onChange={preview.changeRegional}
                onClose={() => dock.close('locale')}
              />
            ),
            review: <AgentReview changed={changed} close={() => dock.close('review')} />,
            history: <HistoryDialog changed={changed} close={() => dock.close('history')} />,
            usage: (
              <UsageDialog
                close={() => dock.close('usage')}
                saved={(key, mergedInto) => {
                  explorer.refresh()
                  preview.keyChanged(key, mergedInto)
                }}
              />
            ),
            health: (
              <ProjectHealth
                close={() => dock.close('health')}
                preview={preview.language && !preview.comparing ? visibleSources : undefined}
                locale={locale}
                edit={edit}
                add={(candidate) => explorer.addStatic(candidate, locale)}
                exclude={explorer.exclude}
                repeat={findRepeated}
              />
            ),
            repeated: (
              <RepeatedDialog
                withPreviewMessage={preview.withPreviewMessage}
                initial=""
                visible={visibleSources.occurrences}
                locate={(occurrence) => preview.send({ type: 'i18n:locate', occurrence })}
                onClose={() => dock.close('repeated')}
                onChoose={(candidate) => {
                  dock.close('repeated')
                  explorer.setDialog({ key: '', locale, candidate })
                }}
                onSaved={changed}
              />
            ),
            media: (
              <MediaLibrary
                scope={scope}
                request={dock.request('media')}
                locales={locales}
                close={() => dock.close('media')}
                changed={() => preview.filesChanged()}
              />
            ),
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
