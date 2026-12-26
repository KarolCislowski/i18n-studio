import { useRef } from 'react'

export function HorizontalDivider({
  height,
  resize,
}: {
  height: number
  resize: (height: number) => void
}) {
  const start = useRef<{ y: number; height: number; space: number } | null>(null)
  return (
    <div
      role="separator"
      aria-label="Upper panel height"
      aria-orientation="horizontal"
      aria-valuemin={25}
      aria-valuemax={75}
      aria-valuenow={height}
      aria-valuetext={height + '%'}
      tabIndex={0}
      className="dock-divider"
      onKeyDown={(event) => {
        const step = event.shiftKey ? 1 : 5
        switch (event.key) {
          case 'ArrowUp':
            resize(height - step)
            break
          case 'ArrowDown':
            resize(height + step)
            break
          case 'Home':
            resize(25)
            break
          case 'End':
            resize(75)
            break
          default:
            return
        }
        event.preventDefault()
      }}
      onPointerDown={(event) => {
        if (event.button !== 0 || !event.isPrimary) return
        const el = event.currentTarget
        const panels = el.parentElement!.querySelectorAll<HTMLElement>(
          ':scope > [role=tabpanel]:not([hidden])',
        )
        const space = Array.from(panels).reduce((sum, panel) => sum + panel.clientHeight, 0)
        if (!space) return
        el.setPointerCapture(event.pointerId)
        start.current = { y: event.clientY, height, space }
      }}
      onLostPointerCapture={() => {
        start.current = null
      }}
      onPointerMove={(event) => {
        const origin = start.current
        if (origin && event.currentTarget.hasPointerCapture(event.pointerId))
          resize(origin.height + ((event.clientY - origin.y) * 100) / origin.space)
      }}
    />
  )
}
