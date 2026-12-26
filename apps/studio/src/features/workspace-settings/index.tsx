import { MarketSettings } from '../media-library'
import AgentTip from '../agent-settings/AgentTip'
import AgentSettings from '../agent-settings'
import { MediaForm } from '../media-form'
import { LanguageManager } from './LanguageManager'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useModalDialog } from '../../shared/useModalDialog'
import { Settings, X, Package } from 'lucide-react'
import { ToolDialog } from '../workspace-windows'
import { workspaceRequest } from '../../shared/catalog'
import './settings.css'

type Scope = ReturnType<typeof import('../../../server/workspaces').workspaceSettings>
type Props = {
  packagesOnly?: boolean
  allowMedia?: boolean
  projectScope?: string | undefined
  locales?: string[]
  setupRequest?: (input: object) => Promise<unknown>
}
export default function WorkspaceSettings(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        className={props.setupRequest || props.packagesOnly ? '' : 'view'}
        type="button"
        onClick={() => setOpen(true)}
      >
        <Settings size={16} />{' '}
        {props.setupRequest || props.packagesOnly ? 'Shared packages' : 'Settings'}
      </button>
      {open &&
        createPortal(<SettingsDialog {...props} close={() => setOpen(false)} />, document.body)}
    </>
  )
}
async function load(request: (input: object) => Promise<unknown>, input: object) {
  return (await request(input)) as Scope
}
export function SettingsDialog({
  allowMedia,
  projectScope,
  locales,
  setupRequest,
  packagesOnly,
  close,
}: Props & { close: () => void }) {
  const [section, selectSection] = useState<
    'packages' | 'languages' | 'media' | 'markets' | 'agents'
  >('packages')
  const [scope, setScope] = useState<Scope>()
  const [chosen, select] = useState<string[]>([])
  const [error, fail] = useState('')
  const [saving, wait] = useState(false)
  const [saved, done] = useState(false)
  const [filter, search] = useState('')
  const request = setupRequest ?? workspaceRequest
  useEffect(() => {
    let active = true
    load(request, {})
      .then((value) => {
        if (active) {
          setScope(value)
          select(
            value.entries
              .filter((item) => value.selected.includes(item.path))
              .map((item) => item.path),
          )
        }
      })
      .catch(() => {
        if (active)
          fail(
            'Could not load packages. Check workspace declarations and i18n-studio.workspaces.json.',
          )
      })
    return () => {
      active = false
    }
  }, [request])
  async function save() {
    if (!scope) return
    wait(true)
    fail('')
    try {
      setScope(await load(request, { revision: scope.revision, selected: chosen }))
      done(true)
    } catch {
      fail('Could not save packages. Check your workspace files and reopen settings.')
    } finally {
      wait(false)
    }
  }
  const entries =
    scope?.entries.filter((item) =>
      (item.name + ' ' + item.path).toLowerCase().includes(filter.trim().toLowerCase()),
    ) ?? []
  const changed =
    scope &&
    (scope.selected.length !== chosen.length ||
      scope.selected.some((path) => !chosen.includes(path)))
  const nested = !!(setupRequest || packagesOnly)
  const ref = useModalDialog(undefined, !nested)
  const content = (
    <>
      {locales && (
        <div className="settings-sections">
          <button
            type="button"
            disabled={saving}
            aria-pressed={section === 'packages'}
            onClick={() => selectSection('packages')}
          >
            Shared packages
          </button>
          <button
            type="button"
            disabled={saving}
            aria-pressed={section === 'languages'}
            onClick={() => selectSection('languages')}
          >
            Languages
          </button>
          <button
            type="button"
            disabled={saving}
            aria-pressed={section === 'agents'}
            onClick={() => selectSection('agents')}
          >
            AI Agents
          </button>
          {allowMedia && (
            <button
              type="button"
              disabled={saving}
              aria-pressed={section === 'markets'}
              onClick={() => selectSection('markets')}
            >
              Markets
            </button>
          )}
          {allowMedia && (
            <button
              type="button"
              disabled={saving}
              aria-pressed={section === 'media'}
              onClick={() => selectSection('media')}
            >
              Media
            </button>
          )}
        </div>
      )}
      {allowMedia && locales && (
        <div hidden={section !== 'media'}>
          <MediaForm locales={locales} busy={saving} wait={wait} />
        </div>
      )}
      {projectScope && section === 'packages' && (
        <AgentTip scope={projectScope} open={() => selectSection('agents')} />
      )}
      {section === 'agents' ? (
        <AgentSettings busy={saving} wait={wait} />
      ) : section === 'markets' ? (
        <MarketSettings busy={saving} wait={wait} />
      ) : section === 'media' ? null : section === 'languages' && locales ? (
        <LanguageManager locales={locales} busy={saving} wait={wait} />
      ) : (
        <>
          {!scope && !error && <p role="status">Finding workspace packages…</p>}
          {scope && (
            <>
              <p>
                Select packages to scan and edit alongside this app. Changes to shared components
                can affect other apps. Check their translations and providers before editing.
              </p>
              {scope.entries.length > 6 && (
                <input
                  type="search"
                  aria-label="Filter packages"
                  placeholder="Filter by package name or path"
                  value={filter}
                  onChange={(event) => search(event.target.value)}
                />
              )}
              <div className="package-options">
                {entries.map(({ path, name }) => (
                  <label key={path}>
                    <input
                      type="checkbox"
                      checked={chosen.includes(path)}
                      disabled={saving}
                      onChange={(event) => {
                        select(
                          event.target.checked
                            ? [...chosen, path]
                            : chosen.filter((p) => p !== path),
                        )
                        done(false)
                      }}
                    />
                    <span>
                      {name}
                      <small>{path}</small>
                    </span>
                  </label>
                ))}
                {!entries.length && (
                  <p>
                    {filter
                      ? 'No matching packages.'
                      : 'No other packages detected. Open Studio from an app listed in the workspace configuration.'}
                  </p>
                )}
              </div>
              {scope.selected.some(
                (path) => !scope.entries.some((entry) => entry.path === path),
              ) && (
                <p role="alert">
                  Some saved packages are unavailable. Saving removes them from the selection.
                </p>
              )}
              <p>
                Save separately to <code>i18n-studio.workspaces.json</code> in this app. Setup undo
                does not change this file.
              </p>
              {saved && (
                <p role="status">
                  Shared packages saved. Run a new scan.
                  {!setupRequest && ' Restart Studio and Next.js to update live inspection.'}
                </p>
              )}
              <footer>
                <span>{chosen.length} selected</span>
                <button type="button" disabled={!changed || saving} onClick={save}>
                  Save packages
                </button>
              </footer>
            </>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </>
  )
  if (!nested)
    return (
      <ToolDialog
        title="Settings"
        className="settings-window"
        close={close}
        busy={saving}
        width={700}
      >
        {content}
      </ToolDialog>
    )
  return (
    <dialog
      ref={ref}
      className="workspace-picker"
      aria-label="Shared packages"
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) close()
      }}
    >
      <header>
        <Package size={20} />
        <h2>Shared packages</h2>
        <button type="button" aria-label="Close settings" disabled={saving} onClick={close}>
          <X size={18} />
        </button>
      </header>
      {content}
    </dialog>
  )
}
