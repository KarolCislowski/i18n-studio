import { HorizontalDivider } from './HorizontalDivider'
import { createContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  Activity,
  CircleHelp,
  Star,
  Table2,
  Settings,
  Copy,
  Earth,
  History,
  Images,
  ListChecks,
  Search,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react'
import './dock.css'

const tools = {
  activity: { name: 'Favorites and recent activity', icon: Star },
  table: { name: 'Translation table', icon: Table2 },
  settings: { name: 'Settings', icon: Settings },
  help: { name: 'Help', icon: CircleHelp },
  health: { name: 'Project health', icon: Activity },
  usage: { name: 'Key usage', icon: Search },
  repeated: { name: 'Repeated project text', icon: Copy },
  history: { name: 'File history', icon: History },
  review: { name: 'Agent Review', icon: ListChecks },
  formats: { name: 'Format playground', icon: Settings2 },
  locale: { name: 'Locale simulator', icon: Earth },
  inspector: { name: 'Inspector', icon: SlidersHorizontal },
  media: { name: 'Media Library', icon: Images },
}
type Tool = keyof typeof tools
type Placement = { tabs: Tool[]; active: Tool; lower: Tool | null; height: number }
export const presets = ['Default', 'Translation', 'Media', 'Review', 'Focus'] as const
export type Preset = (typeof presets)[number]
const clamp = (height: number) => Math.max(25, Math.min(75, Math.round(height)))
const initial: Placement = { tabs: ['inspector'], active: 'inspector', lower: null, height: 50 }
export const DockContext = createContext<{
  scope: string
  tool: Tool
  request: number
  shelf: HTMLDivElement | null
  layer: number
  raise: () => void
  front: boolean
  docked: boolean
  dock: () => void
  detach: () => void
} | null>(null)

function read(key: string): Placement {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      Array.isArray(saved?.tabs) &&
      saved.tabs.every((id: unknown) => typeof id === 'string' && Object.hasOwn(tools, id)) &&
      new Set(saved.tabs).size === saved.tabs.length &&
      saved.tabs.includes(saved.active) &&
      saved.tabs.includes('inspector')
    )
      return {
        tabs: saved.tabs,
        active: saved.active,
        lower:
          saved.lower !== saved.active && saved.tabs.includes(saved.lower) ? saved.lower : null,
        height: Number.isFinite(saved.height) ? clamp(saved.height) : 50,
      }
  } catch {
    // Layout storage is optional.
  }
  return initial
}

export function useDock(scope: string, reveal: () => void) {
  const key = 'i18n-studio.dock.' + scope
  const [placement, set] = useState(() => read(key))
  const { tabs, active, lower } = placement
  const [requests, open] = useState<Partial<Record<Tool, number>>>({})
  const request = (tool: Tool) => requests[tool] || (tabs.includes(tool) ? 1 : 0)
  function show(tool: Tool) {
    if (tool === lower) reveal()
    else if (tabs.includes(tool)) select(tool)
    else open((prev) => ({ ...prev, [tool]: (prev[tool] ?? 0) + 1 }))
  }
  function remove(tool: Tool) {
    const remaining = tabs.filter((t) => t !== tool)
    const next =
      active === tool ? (remaining.find((t) => t !== lower) ?? remaining[0] ?? 'inspector') : active
    set({
      ...placement,
      tabs: remaining,
      active: next,
      lower: tool === lower || lower === next ? null : lower,
    })
  }
  function close(tool: Tool) {
    open((prev) => ({ ...prev, [tool]: 0 }))
    if (tabs.includes(tool)) remove(tool)
  }
  function attach(tool: Tool) {
    reveal()
    set({ ...placement, tabs: tabs.includes(tool) ? tabs : [...tabs, tool], active: tool })
  }
  function detach(tool: Tool) {
    open((prev) => ({ ...prev, [tool]: (prev[tool] ?? 0) + 1 }))
    remove(tool)
  }
  useEffect(() => {
    try {
      const saved = placement.tabs.includes('inspector')
        ? placement
        : { ...placement, tabs: ['inspector', ...placement.tabs] }
      localStorage.setItem(key, JSON.stringify(saved))
    } catch {
      // Keep the current layout in memory.
    }
  }, [placement, key])
  function select(tool: Tool) {
    reveal()
    set({ ...placement, active: tool, lower: tool === lower ? active : lower })
  }
  function reorder(tool: Tool, index: number) {
    const next = tabs.filter((t) => t !== tool)
    next.splice(index, 0, tool)
    set({ ...placement, tabs: next, active: tool, lower: tool === lower ? active : lower })
  }
  function preset(name: Preset) {
    const primary: Tool = name === 'Review' ? 'health' : 'inspector'
    const secondary: Tool | null =
      name === 'Media'
        ? 'media'
        : name === 'Translation'
          ? 'formats'
          : name === 'Review'
            ? 'history'
            : null
    const opened = (Object.keys(tools) as Tool[]).filter((tool) => request(tool))
    const order = Array.from(
      new Set<Tool>([primary, ...(secondary ? [secondary] : []), 'inspector', ...tabs, ...opened]),
    )
    set({ tabs: order, active: primary, lower: secondary, height: 50 })
  }
  function split(value: string) {
    const tool = tabs.find((t) => t === value && t !== active)
    set({ ...placement, lower: tool ?? null })
    if (tool) reveal()
  }
  function resize(value: number) {
    set((prev) => ({ ...prev, height: clamp(value) }))
  }
  const choices = tabs
    .filter((tool) => tool !== active)
    .map((tool) => ({ tool, label: tools[tool].name }))
  return {
    ...placement,
    choices,
    split,
    resize,
    preset,
    request,
    select,
    reorder,
    show,
    attach,
    close,
    detach,
    scope,
  }
}

export type Dock = ReturnType<typeof useDock>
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
  panels,
}: {
  dock: Dock
  visible: boolean
  panels: Record<Tool, ReactNode>
}) {
  const { tabs, active, scope } = dock
  const [shelf, setShelf] = useState<HTMLDivElement | null>(null)
  const [stack, setStack] = useState<Tool[]>([])
  function raise(tool: Tool) {
    setStack((prev) => (prev.at(-1) === tool ? prev : [...prev.filter((t) => t !== tool), tool]))
  }
  const floating = stack.filter((t) => dock.request(t) && !tabs.includes(t))
  const grouped = tabs.length > 1 || !tabs.includes('inspector')
  return (
    <div className={grouped && tabs.length && visible ? 'right-dock' : 'undocked'}>
      <div ref={setShelf} className="window-shelf" />
      {grouped && visible && tabs.length > 0 && <Tabs dock={dock} />}
      {visible && dock.lower && <HorizontalDivider height={dock.height} resize={dock.resize} />}
      {(Object.keys(tools) as Tool[]).map((tool) => {
        const docked = tabs.includes(tool)
        const request = dock.request(tool)
        if (!request) return null
        const panel = grouped && docked
        const bottom = dock.lower === tool
        const hidden = docked && (!visible || (active !== tool && !bottom))
        return (
          <div
            key={tool}
            className={docked ? 'tool-slot' : 'floating-slot'}
            hidden={hidden}
            style={
              panel && dock.lower
                ? { order: bottom ? 3 : 1, flexGrow: bottom ? 100 - dock.height : dock.height }
                : undefined
            }
            {...(panel && visible
              ? { role: 'tabpanel', id: 'panel-' + tool, 'aria-labelledby': 'tab-' + tool }
              : {})}
          >
            <DockContext.Provider
              value={{
                scope,
                tool,
                request,
                shelf,
                layer: 100 + floating.indexOf(tool),
                front: floating.at(-1) === tool,
                raise: () => raise(tool),
                docked,
                dock: () => dock.attach(tool),
                detach: () => dock.detach(tool),
              }}
            >
              {panels[tool]}
            </DockContext.Provider>
          </div>
        )
      })}
    </div>
  )
}
