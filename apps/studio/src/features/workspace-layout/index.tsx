import { presets, type Dock, type Preset } from '../workspace-docking'
import { PanelsTopLeft, RotateCcw } from 'lucide-react'
import { useRef } from 'react'
import type { Layout } from './useLayout'
import './layout.css'
export { useLayout } from './useLayout'

type Panel = Layout['catalog']

export function Splitter({ panel }: { panel: Panel }) {
  const start = useRef<{ x: number; width: number }>(null)
  const { name, min, max, value, resize } = panel
  const direction = name === 'catalog' ? 1 : -1
  const label = name === 'catalog' ? 'Catalog width' : 'Inspector width'
  return (
    <div
      className="panel-splitter"
      role="separator"
      aria-orientation="vertical"
      aria-label={label}
      tabIndex={0}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={value + ' pixels'}
      title={label + ' · Drag or use arrow keys'}
      onKeyDown={(event) => {
        const step = direction * (event.shiftKey ? 1 : 10)
        switch (event.key) {
          case 'Home':
            resize(min)
            break
          case 'End':
            resize(max)
            break
          case 'ArrowLeft':
            resize(value - step)
            break
          case 'ArrowRight':
            resize(value + step)
            break
          default:
            return
        }
        event.preventDefault()
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return
        event.currentTarget.setPointerCapture(event.pointerId)
        start.current = { x: event.clientX, width: value }
      }}
      onPointerMove={(event) => {
        if (!start.current || !event.currentTarget.hasPointerCapture(event.pointerId)) return
        resize(start.current.width + (event.clientX - start.current.x) * direction)
      }}
      onLostPointerCapture={() => {
        start.current = null
      }}
    />
  )
}

export function LayoutMenu({
  layout,
  catalogOnly,
  dock,
  pinned,
  pin,
  canPin,
}: {
  layout: Layout
  catalogOnly: boolean
  dock: Dock
  pinned: boolean
  pin: (value: boolean) => void
  canPin: boolean
}) {
  const menu = useRef<HTMLDivElement>(null)
  function apply(name: Preset, reset = false) {
    menu.current?.hidePopover()
    layout.endPeek()
    dock.preset(name)
    if (reset) {
      layout.reset()
      pin(false)
    } else layout.update({ left: name !== 'Focus', right: name !== 'Focus' })
  }

  return (
    <>
      <button aria-label="Workspace layout" title="Workspace layout" popoverTarget="layout-options">
        <PanelsTopLeft />
      </button>
      <div ref={menu} popover="auto" id="layout-options" role="group" aria-label="Workspace layout">
        <strong>Workspace layout</strong>
        <div className="layout-presets" role="group" aria-label="Layout presets">
          {presets
            .filter((name) => !catalogOnly || (name !== 'Media' && name !== 'Focus'))
            .map((name) => (
              <button key={name} onClick={() => apply(name)}>
                {name}
              </button>
            ))}
          {!catalogOnly && (
            <button
              aria-keyshortcuts="Alt+p"
              title="Hold Alt+P for a temporary preview"
              onClick={() => {
                menu.current?.hidePopover()
                layout.togglePeek()
              }}
            >
              {layout.peeking ? 'End peek' : 'Peek preview'}
            </button>
          )}
        </div>
        {dock.choices.length > 0 && (
          <label>
            Lower panel
            <select
              value={dock.lower ?? ''}
              onChange={(event) => dock.split(event.currentTarget.value)}
            >
              <option value="">No split</option>
              {dock.choices.map(({ tool, label }) => (
                <option key={tool} value={tool}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {!catalogOnly && (
          <label>
            <input
              type="checkbox"
              checked={pinned}
              disabled={!canPin}
              onChange={(event) => pin(event.target.checked)}
            />
            Pin inspection
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={layout.compact}
            onChange={(event) => layout.update({ compact: event.target.checked })}
          />{' '}
          Compact mode
        </label>
        {(catalogOnly ? [layout.catalog] : [layout.catalog, layout.inspector]).map(
          ({ name, min, max, value, resize }) => (
            <label key={name} className="panel-range">
              {name === 'catalog' ? 'Catalog width' : 'Inspector width'}{' '}
              <span aria-hidden="true">{value} px</span>
              <input
                type="range"
                min={min}
                max={max}
                value={value}
                onChange={(event) => resize(event.target.valueAsNumber)}
              />
            </label>
          ),
        )}
        <button onClick={() => apply('Default', true)}>
          <RotateCcw /> Reset layout
        </button>
      </div>
    </>
  )
}
