import { createContext, useContext, type ReactNode } from 'react'
import { FileText, KeyRound, Star } from 'lucide-react'
import type { CatalogRow } from '../../shared/catalog'
import { ToolDialog } from '../workspace-windows'
import type { Activity } from './useActivity'
import './activity.css'
export { useActivity, useRecent } from './useActivity'

const Context = createContext<Activity | null>(null)
export const ActivityProvider = Context.Provider

function StarToggle({ activity, id, label }: { activity: Activity; id: string; label: string }) {
  const pinned = activity.pins.has(id)
  return (
    <label className="activity-star" title={pinned ? 'Remove from favorites' : 'Add to favorites'}>
      <input
        type="checkbox"
        aria-label={'Favorite ' + label}
        checked={pinned}
        onChange={() => activity.toggle(id)}
      />
      <Star aria-hidden="true" fill={pinned ? 'currentColor' : 'none'} />
    </label>
  )
}

export function FavoriteRow({
  view,
  keyName,
  children,
}: {
  view?: string
  keyName?: string
  children: ReactNode
}) {
  const activity = useContext(Context)
  if (!activity) return children
  const id = view ? activity.paths.get(view) : 'key:' + keyName
  const label = id && activity.views.get(id)
  if (!id || (!label && !activity.keys.has(id))) return children
  return (
    <div className="favorite-row">
      {children}
      <StarToggle
        activity={activity}
        id={id}
        label={label ? 'view ' + label.name : 'key ' + keyName}
      />
    </div>
  )
}

type Props = {
  activity: Activity
  openView: (path: string) => void
  edit: (row: CatalogRow) => void
  close: () => void
  clear: () => void
}
export function ActivityDialog({ activity, openView, edit, close, clear }: Props) {
  const { state, keys, views } = activity
  function group(title: string, ids: string[]) {
    const entries = ids
      .map((id) => {
        const view = views.get(id)
        const row = keys.get(id)
        if (!view && !row) return null
        return (
          <div key={id} className="favorite-row">
            <button
              onClick={() => {
                close()
                if (view) openView(view.path)
                if (row) {
                  activity.remember(id)
                  edit(row)
                }
              }}
            >
              {view ? <FileText /> : <KeyRound />}
              <span>
                {view?.name ?? row?.key}
                {view && <small>{view.path}</small>}
              </span>
            </button>
            <StarToggle
              activity={activity}
              id={id}
              label={view ? 'view ' + view.name : 'key ' + row?.key}
            />
          </div>
        )
      })
      .filter(Boolean)
    if (!entries.length && title !== 'Favorites') return null
    return (
      <div role="region" aria-label={title}>
        <h3>{title}</h3>
        {entries.length ? entries : <p>Use the star beside a view or key to pin it here.</p>}
      </div>
    )
  }
  return (
    <ToolDialog
      title="Favorites and recent activity"
      className="activity-dialog"
      closeLabel="Close activity"
      close={close}
      width={560}
      height={560}
    >
      <div className="activity-items">
        {group('Favorites', state.pins)}
        {group('Recent views', state.recentViews)}
        {group('Recently edited keys', state.editedKeys)}
        {group('Recent keys', state.recentKeys)}
      </div>
      {state.recentKeys.length || state.recentViews.length || state.editedKeys.length ? (
        <button className="clear-activity" onClick={clear}>
          Clear recent activity
        </button>
      ) : (
        <p>No recent activity</p>
      )}
    </ToolDialog>
  )
}
