import LanguagePreview, { isLanguageState, type LanguageState } from '../features/language-preview'
import { useEffect, useRef, useState } from 'react'
import ViewCatalog, { playgroundOrigin } from '../features/view-catalog'
import Inspector, { isSelection, type Selection } from '../features/inspector'

export default function Workspace() {
  const preview = useRef<Window | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [language, setLanguage] = useState<LanguageState | null>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(() => {
    function receive(event: MessageEvent<unknown>) {
      if (!preview.current || event.source !== preview.current || event.origin !== playgroundOrigin)
        return
      const data = event.data
      if (isLanguageState(data)) {
        setLanguage(data)
        const locale = data.mode === 'profile' ? data.profileLocale : data.mode
        setSelection((current) => current && { ...current, locale })
      }
      if (isSelection(event.data)) setSelection(event.data)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [])
  return (
    <>
      <header>
        <strong>i18n Studio</strong>
        <span>Local workspace</span>
      </header>
      <main>
        <ViewCatalog
          onOpen={(event) => {
            event.preventDefault()
            preview.current = window.open(event.currentTarget.href, '_blank')
            setBlocked(!preview.current)
            setLanguage(null)
            setSelection(null)
          }}
        />
        {blocked && <p role="alert">Allow pop-ups to connect the playground.</p>}
        {language && (
          <LanguagePreview
            state={language}
            onChange={(mode) => {
              preview.current?.postMessage({ type: 'i18n:preview', mode }, playgroundOrigin)
            }}
          />
        )}
        <Inspector
          selection={selection}
          onCatalogValue={({ key, locale }, value) => {
            setSelection((current) =>
              current?.key === key
                ? { ...current, values: { ...current.values, [locale]: value } }
                : current,
            )
          }}
        />
      </main>
    </>
  )
}
