import { createPortal } from 'react-dom'
import { DockContext } from '../workspace-docking'
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import {
  PanelRightOpen,
  ExternalLink,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  RotateCcw,
  Scaling,
  X,
} from 'lucide-react'
import { edges, type Viewport } from './geometry'
import { useWindow } from './useWindow'
import './window.css'

type Props = {
  id: string
  title: string
  preferred: Viewport
  ref: RefObject<HTMLElement | null>
  children: ReactNode
  className: string
  request: number
  busy: boolean
  closeLabel?: string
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
  closeLabel,
  close,
  cancel,
}: Props) {
  const dock = useContext(DockContext)
  const docked = dock?.docked ?? false
  const inspector = dock?.tool === 'inspector'
  const embedded = inspector && docked
  const Frame = inspector ? 'div' : 'dialog'
  const key = 'i18n-studio.window.' + id
  const { bounds, docking, maximized, start, keyboard, toggle, reset, pointer } = useWindow(
    key,
    preferred,
    dock?.dock,
  )
  const [hiddenAt, hide] = useState<number>()
  const minimized = !docked && hiddenAt === request
  const restore = useRef<HTMLButtonElement>(null)
  const front = dock?.front ?? true
  const raise = () => {
    if (!docked) dock?.raise()
  }
  const wasFloating = useRef(false)
  const opener = useRef(document.activeElement)
  useLayoutEffect(() => {
    // A command palette action can unmount its input in the same commit.
    const trigger = opener.current?.isConnected ? opener.current : document.activeElement
    return () => {
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])
  useLayoutEffect(() => {
    if (minimized) restore.current?.focus()
    else if (!docked) {
      raise()
      ref.current?.focus()
    } else if (embedded && wasFloating.current && !ref.current?.closest('[role=tabpanel]')) {
      ref.current?.querySelector<HTMLButtonElement>('.detach-inspector')?.focus()
    }
    wasFloating.current = !docked
  }, [minimized, request, ref, docked, embedded])
  useEffect(() => {
    if (embedded) return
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
        (!docked && front && event.target === document.body) ||
        (event.target instanceof Node && ref.current?.contains(event.target))
      ) {
        event.preventDefault()
        cancel()
      }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [minimized, busy, cancel, ref, docked, embedded, front])
  const sizeLabel = maximized ? 'Restore window' : 'Maximize window'
  const SizeIcon = maximized ? Minimize2 : Maximize2
  return (
    <>
      <Frame
        open={!minimized}
        role={inspector && !embedded ? 'dialog' : undefined}
        tabIndex={inspector && !embedded ? -1 : undefined}
        onPointerDownCapture={raise}
        onFocusCapture={raise}
        ref={(node: HTMLElement | null) => {
          ref.current = node
        }}
        aria-label={embedded ? undefined : title}
        className={embedded ? 'inspector-host' : 'workspace-picker workspace-window ' + className}
        data-docked={docked || undefined}
        style={
          docked
            ? undefined
            : {
                zIndex: dock?.layer,
                left: bounds.x,
                top: bounds.y,
                width: bounds.width,
                height: bounds.height,
              }
        }
        {...pointer}
      >
        {!embedded && (
          <div className="window-bar">
            {docked ? (
              <>
                <h2>{title}</h2>
                <button aria-label={'Detach ' + title} title="Detach window" onClick={dock?.detach}>
                  <ExternalLink />
                </button>
              </>
            ) : (
              <>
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
                {dock && (
                  <button
                    aria-label={'Dock ' + title}
                    title="Dock in right panel"
                    onClick={dock.dock}
                  >
                    <PanelRightOpen />
                  </button>
                )}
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
              </>
            )}
            <button
              aria-label={closeLabel ?? 'Close ' + title.toLowerCase()}
              title="Close"
              disabled={busy}
              onClick={close}
            >
              <X />
            </button>
          </div>
        )}
        <div className={embedded ? 'inspector-host' : 'window-content'}>{children}</div>
        {!docked &&
          !maximized &&
          edges.map((edge) => (
            <div
              key={edge}
              data-edge={edge}
              style={{ cursor: edge + '-resize' }}
              onPointerDown={(e) => start(e, edge)}
            />
          ))}
      </Frame>
      {docking && <div className="dock-guide">Release to dock</div>}
      {minimized &&
        dock?.shelf &&
        createPortal(
          <button
            ref={restore}
            className="window-restore"
            aria-label={'Restore ' + title}
            onClick={() => hide(undefined)}
          >
            <Maximize2 />
            {title}
          </button>,
          dock.shelf,
        )}
    </>
  )
}
