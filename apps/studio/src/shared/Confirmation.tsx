import type { ReactNode } from 'react'
import { useModalDialog } from './useModalDialog'

export function Confirmation({
  title,
  busy,
  cancel,
  children,
}: {
  title: string
  busy: boolean
  cancel: () => void
  children: ReactNode
}) {
  const ref = useModalDialog()
  return (
    <dialog
      className="workspace-picker"
      aria-label={title}
      ref={ref}
      onCancel={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (!busy) cancel()
      }}
    >
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}
