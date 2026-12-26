import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { centered, fit, transform, type Action, type Bounds, type Viewport } from './geometry'

type Placement = { bounds?: Bounds; maximized: boolean }
const defaults = { maximized: false }
function read(key: string): Placement {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    const b = saved?.bounds
    if (
      b &&
      [b.x, b.y, b.width, b.height].every(Number.isSafeInteger) &&
      b.width > 0 &&
      b.height > 0
    )
      return {
        bounds: { x: b.x, y: b.y, width: b.width, height: b.height },
        maximized: saved.maximized === true,
      }
    if (saved?.maximized === true && !b) return { maximized: true }
  } catch {
    /* Storage is optional. */
  }
  return defaults
}
const viewport = () => ({ width: window.innerWidth, height: window.innerHeight })
type Gesture = { id: number; action: Action; x: number; y: number; start: Bounds }
export function useWindow(key: string, preferred: Viewport, dock?: () => void) {
  const [saved, save] = useState(() => read(key))
  const [screen, setScreen] = useState(viewport)
  const [live, preview] = useState<Bounds>()
  const [docking, guide] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  useEffect(() => {
    const resize = () => setScreen(viewport())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(saved))
    } catch {
      /* Keep the in-memory placement. */
    }
  }, [saved, key])
  const { maximized } = saved
  const bounds = maximized
    ? { x: 0, y: 0, ...screen }
    : fit(live ?? saved.bounds ?? centered(screen, preferred), screen)
  function start(event: PointerEvent, action: Action) {
    if (maximized || event.button !== 0 || gesture.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    gesture.current = {
      id: event.pointerId,
      action,
      x: event.clientX,
      y: event.clientY,
      start: bounds,
    }
  }
  function atEdge(g: Gesture, event: PointerEvent) {
    return (
      !!dock && g.action === 'move' && event.clientX >= screen.width - 48 && event.clientX - g.x > 6
    )
  }
  function move(event: PointerEvent) {
    const g = gesture.current
    if (g?.id !== event.pointerId) return
    guide(atEdge(g, event))
    preview(transform(g.start, g.action, event.clientX - g.x, event.clientY - g.y, screen))
  }
  function finish(event: PointerEvent) {
    if (gesture.current?.id !== event.pointerId) return
    guide(false)
    if (event.type === 'pointerup' && atEdge(gesture.current, event)) dock?.()
    else if (event.type === 'pointerup' && live) save({ bounds, maximized: false })
    gesture.current = null
    preview(undefined)
  }
  function keyboard(event: KeyboardEvent, action: Action) {
    const step = event.shiftKey ? 1 : 16
    const dx = event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0
    const dy = event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0
    if (maximized || (!dx && !dy)) return
    event.preventDefault()
    event.stopPropagation()
    save({ bounds: transform(bounds, action, dx, dy, screen), maximized: false })
  }
  return {
    bounds,
    docking,
    maximized,
    start,
    keyboard,
    toggle: () => save({ ...saved, maximized: !maximized }),
    reset: () => save(defaults),
    pointer: {
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: finish,
      onLostPointerCapture: finish,
    },
  }
}
