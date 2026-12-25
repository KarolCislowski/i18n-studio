import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { Maximize2, Minimize2, Minus, Move, RotateCcw, Scaling, X } from 'lucide-react'
import { edges, type Viewport } from './geometry'
import { useWindow } from './useWindow'
import './window.css'

type Props = {
  id: string
  title: string
  preferred: Viewport
  ref: RefObject<HTMLDialogElement | null>
  children: ReactNode
  className: string
  request: number
  busy: boolean
  close: () => void
  cancel: () => void
}

export function WorkspaceWindow({
  id,
  title,
  preferred,
  ref,
  children,
  className,
  request,
  busy,
  close,
  cancel,
}: Props) {
  const key = 'i18n-studio.window.' + id
  const { bounds, maximized, start, keyboard, toggle, reset, pointer } = useWindow(key, preferred)
  const [hiddenAt, hide] = useState<number>()
  const minimized = hiddenAt === request
  const restore = useRef<HTMLButtonElement>(null)
  const opener = useRef(document.activeElement)
  useLayoutEffect(() => {
    const trigger = opener.current
    return () => {
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])
  useLayoutEffect(() => {
    if (minimized) restore.current?.focus()
    else ref.current?.focus()
  }, [minimized, request, ref])
  useEffect(() => {
    // Pagination can disable the focused button, moving focus to the document body.
    function escape(event: KeyboardEvent) {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        minimized ||
        busy ||
        document.querySelector('dialog:modal')
      )
        return
      if (
        event.target === document.body ||
        (event.target instanceof Node && ref.current?.contains(event.target))
      ) {
        event.preventDefault()
        cancel()
      }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [minimized, busy, cancel, ref])
  const sizeLabel = maximized ? 'Restore window' : 'Maximize window'
  const SizeIcon = maximized ? Minimize2 : Maximize2
  return (
    <>
      <dialog
        open={!minimized}
        ref={ref}
        aria-label={title}
        className={'workspace-picker workspace-window ' + className}
        style={{ left: bounds.x, top: bounds.y, width: bounds.width, height: bounds.height }}
        {...pointer}
      >
        <div className="window-bar">
          <button
            aria-label="Move window"
            title="Drag or use arrow keys to move"
            disabled={maximized}
            onPointerDown={(e) => start(e, 'move')}
            onKeyDown={(e) => keyboard(e, 'move')}
          >
            <Move />
          </button>
          <h2 onPointerDown={(e) => start(e, 'move')} onDoubleClick={toggle}>
            {title}
          </h2>
          <button
            aria-label="Resize window"
            title="Use arrow keys to resize"
            disabled={maximized}
            onPointerDown={(e) => start(e, 'se')}
            onKeyDown={(e) => keyboard(e, 'se')}
          >
            <Scaling />
          </button>
          <button aria-label="Reset window" title="Reset window" onClick={reset}>
            <RotateCcw />
          </button>
          <button
            aria-label="Minimize window"
            title="Minimize window"
            onClick={() => hide(request)}
          >
            <Minus />
          </button>
          <button aria-label={sizeLabel} title={sizeLabel} onClick={toggle}>
            <SizeIcon />
          </button>
          <button
            aria-label={'Close ' + title.toLowerCase()}
            title="Close"
            disabled={busy}
            onClick={close}
          >
            <X />
          </button>
        </div>
        <div className="window-content">{children}</div>
        {!maximized &&
          edges.map((edge) => (
            <div
              key={edge}
              data-edge={edge}
              style={{ cursor: edge + '-resize' }}
              onPointerDown={(e) => start(e, edge)}
            />
          ))}
      </dialog>
      {minimized && (
        <button
          ref={restore}
          className="window-restore"
          aria-label={'Restore ' + title}
          onClick={() => hide(undefined)}
        >
          <Maximize2 />
          {title}
        </button>
      )}
    </>
  )
}
