import { useLayoutEffect, useRef } from 'react'

export function useModalDialog(initialFocus?: string, suspended = false) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    if (suspended) return
    const dialog = ref.current!
    dialog.showModal()
    if (initialFocus) dialog.querySelector<HTMLElement>(initialFocus)?.focus()
    // Close before React detaches the node so the browser can restore focus to the opener.
    return () => dialog.close()
  }, [initialFocus, suspended])
  return ref
}
