import { useEffect, useState } from 'react'

export function usePeek(disabled: boolean) {
  const [mode, set] = useState<'held' | 'toggle' | null>(null)
  useEffect(() => {
    if (disabled) return
    const clear = () => set(null)
    function press(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || document.querySelector('dialog:modal'))
        return
      if (event.key === 'Escape' && mode) {
        event.preventDefault()
        clear()
        return
      }
      const target = event.target
      if (
        event.repeat ||
        event.code !== 'KeyP' ||
        !event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.closest('input,textarea,select,[role=textbox]')))
      )
        return
      event.preventDefault()
      set('held')
    }
    function release(event: KeyboardEvent) {
      if (event.code === 'KeyP' || event.key === 'Alt') set((m) => (m === 'held' ? null : m))
    }
    function blur() {
      set((m) => (m === 'held' ? null : m))
    }
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', release)
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('keyup', release)
      window.removeEventListener('blur', blur)
    }
  }, [mode, disabled])
  return {
    peeking: !!mode,
    togglePeek: () => set(mode ? null : 'toggle'),
    endPeek: () => set(null),
  }
}
