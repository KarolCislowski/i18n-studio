import { studioWindow } from './studioWindow'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { isPreviewRequest, previewCookie, type PreviewMode } from '../../shared/i18n/preview'

export function useLanguagePreview(origin: string, mode: PreviewMode, profileLocale: string) {
  const router = useRouter()
  useEffect(() => {
    const studio = studioWindow()
    if (!studio) return
    function receive(event: MessageEvent<unknown>) {
      if (event.origin !== origin || event.source !== studio || !isPreviewRequest(event.data))
        return
      const next = event.data.mode
      const value = next === 'profile' ? '; Max-Age=0' : next
      document.cookie = previewCookie + '=' + value + '; Path=/; SameSite=Strict'
      router.refresh()
    }
    window.addEventListener('message', receive)
    studio.postMessage({ type: 'i18n:language', mode, profileLocale }, origin)
    return () => window.removeEventListener('message', receive)
  }, [origin, mode, profileLocale, router])
}
