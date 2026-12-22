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

export function LayoutMenu({ layout, catalogOnly }: { layout: Layout; catalogOnly: boolean }) {
  return (
    <>
      <button aria-label="Workspace layout" title="Workspace layout" popoverTarget="layout-options">
        <PanelsTopLeft />
      </button>
      <div popover="auto" id="layout-options" role="group" aria-label="Workspace layout">
        <strong>Workspace layout</strong>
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
        <button onClick={layout.reset}>
          <RotateCcw /> Reset layout
        </button>
      </div>
    </>
  )
}
