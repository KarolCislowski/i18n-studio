import { createContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Images, SlidersHorizontal } from 'lucide-react'
import './dock.css'

const tools = {
  inspector: { name: 'Inspector', icon: SlidersHorizontal },
  media: { name: 'Media Library', icon: Images },
}
type Tool = keyof typeof tools
type Placement = { tabs: Tool[]; active: Tool }
const initial: Placement = { tabs: ['inspector'], active: 'inspector' }
export const DockContext = createContext<{
  docked: boolean
  dock: () => void
  detach: () => void
} | null>(null)

function read(key: string): Placement {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      Array.isArray(saved?.tabs) &&
      saved.tabs.includes('inspector') &&
      saved.tabs.includes('media') &&
      saved.tabs.length === 2 &&
      saved.tabs.includes(saved.active)
    )
      return { tabs: saved.tabs, active: saved.active }
  } catch {
    // Layout storage is optional.
  }
  return initial
}

export function useDock(scope: string, reveal: () => void) {
  const key = 'i18n-studio.dock.' + scope
  const [placement, set] = useState(() => read(key))
  const { tabs, active } = placement
  const docked = tabs.includes('media')
  const [request, open] = useState(docked ? 1 : 0)
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(placement))
    } catch {
      // Keep the current layout in memory.
    }
  }, [placement, key])
  function select(tool: Tool) {
    reveal()
    set({ tabs, active: tool })
  }
  function reorder(tool: Tool, index: number) {
    const next = tabs.filter((t) => t !== tool)
    next.splice(index, 0, tool)
    set({ tabs: next, active: tool })
  }
  return {
    tabs,
    active,
    docked,
    request,
    select,
    reorder,
    showMedia: () => {
      if (docked) select('media')
      else open((n) => n + 1)
    },
    close: () => {
      open(0)
      set(initial)
    },
    dock: () => {
      reveal()
      set({ tabs: [...tabs, 'media'], active: 'media' })
    },
    detach: () => set(initial),
  }
}

type Dock = ReturnType<typeof useDock>
function Tabs({ dock }: { dock: Dock }) {
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef<Tool | null>(null)
  const { tabs, active, select, reorder } = dock
  useLayoutEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[aria-selected=true]')?.focus()
  }, [active, tabs])
  return (
    <div ref={ref} className="dock-tabs" role="tablist" aria-label="Workspace tools">
      {tabs.map((tool, index) => {
        const { name, icon: Icon } = tools[tool]
        return (
          <button
            role="tab"
            id={'tab-' + tool}
            aria-controls={'panel-' + tool}
            aria-selected={tool === active}
            tabIndex={tool === active ? 0 : -1}
            key={tool}
            draggable
            title={name + ' · Drag or press Ctrl+Shift+Left or Right to reorder'}
            onDragStart={(e) => {
              dragging.current = tool
              e.dataTransfer.setData('text/plain', name)
            }}
            onDragEnd={() => {
              dragging.current = null
            }}
            onDragOver={(e) => {
              if (dragging.current) e.preventDefault()
            }}
            onDrop={(e) => {
              if (dragging.current) {
                e.preventDefault()
                reorder(dragging.current, index)
                dragging.current = null
              }
            }}
            onClick={() => select(tool)}
            onKeyDown={(e) => {
              const delta = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              const next =
                e.key === 'Home'
                  ? 0
                  : e.key === 'End'
                    ? tabs.length - 1
                    : delta
                      ? (index + delta + tabs.length) % tabs.length
                      : -1
              const target = tabs[next]
              if (!target) return
              e.preventDefault()
              if (e.ctrlKey && e.shiftKey) reorder(tool, next)
              else select(target)
            }}
          >
            <Icon size={16} />
            {name}
          </button>
        )
      })}
    </div>
  )
}

export function RightDock({
  dock,
  visible,
  inspector,
  children,
}: {
  dock: Dock
  visible: boolean
  inspector: ReactNode
  children: ReactNode
}) {
  const { docked, active } = dock
  function panel(tool: Tool) {
    return docked
      ? {
          role: 'tabpanel',
          id: 'panel-' + tool,
          'aria-labelledby': 'tab-' + tool,
          hidden: active !== tool,
        }
      : undefined
  }
  return (
    <div className={docked ? 'right-dock' : 'undocked'} hidden={docked && !visible}>
      {docked && <Tabs dock={dock} />}
      <div {...panel('inspector')}>{inspector}</div>
      <div {...panel('media')}>
        <DockContext.Provider value={dock}>{children}</DockContext.Provider>
      </div>
    </div>
  )
}
