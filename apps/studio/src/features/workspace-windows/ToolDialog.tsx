import { useContext, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { DockContext } from '../workspace-docking'
import { useModalDialog } from '../../shared/useModalDialog'
import { WorkspaceWindow } from './WorkspaceWindow'

type Props = {
  children: ReactNode
  className: string
  title: string
  close: () => void
  cancel?: () => void
  closeLabel?: string
  busy?: boolean
  width?: number
  height?: number
}

export function ToolDialog({
  children,
  className,
  title,
  close,
  cancel = close,
  closeLabel = 'Close ' + title.toLowerCase(),
  busy = false,
  width = 820,
  height = 740,
}: Props) {
  const dock = useContext(DockContext)
  const ref = useRef<HTMLDialogElement>(null)
  const modal = useModalDialog(undefined, !!dock)
  if (!dock)
    return (
      <dialog
        ref={modal}
        className={className}
        aria-label={title}
        onCancel={(e) => {
          e.preventDefault()
          e.stopPropagation()
          if (!busy) cancel()
        }}
      >
        <div className="repeat-title">
          <h2>{title}</h2>
          <button aria-label={closeLabel} disabled={busy} onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </dialog>
    )
  return (
    <WorkspaceWindow
      id={dock.scope + '.' + dock.tool}
      title={title}
      request={dock.request}
      ref={ref}
      preferred={{ width, height }}
      busy={busy}
      className={className}
      close={close}
      cancel={cancel}
      closeLabel={closeLabel}
    >
      {children}
    </WorkspaceWindow>
  )
}
