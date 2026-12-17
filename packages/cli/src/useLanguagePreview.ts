import { studioWindow } from './studioWindow.js'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { isPreviewRequest, previewCookie, type PreviewMode } from './preview.js'

export function useLanguagePreview(
  origin: string,
  mode: PreviewMode,
  profileLocale: string,
  catalogs: Record<string, unknown>,
  pseudolocalization: boolean,
  localeSimulator: boolean,
  comparison: boolean,
  requestSampleKeys?: string[],
) {
  const router = useRouter()
  useEffect(() => {
    const studio = studioWindow()
    if (!studio) return
    const isolated = comparison && new URL(location.href).searchParams.has('__i18nLanguage')
    const previous = document.documentElement.lang
    if (isolated) document.documentElement.lang = mode === 'profile' ? profileLocale : mode
    function receive(event: MessageEvent<unknown>) {
      if (
        isolated ||
        event.origin !== origin ||
        event.source !== studio ||
        !isPreviewRequest(event.data, Object.keys(catalogs))
      )
        return
      const next = event.data.mode
      const value = next === 'profile' ? '; Max-Age=0' : next
      document.cookie = previewCookie + '=' + value + '; Path=/; SameSite=Strict'
      router.refresh()
    }
    window.addEventListener('message', receive)
    studio.postMessage(
      {
        type: 'i18n:language',
        mode,
        profileLocale,
        pseudolocalization,
        localeSimulator,
        comparison,
        requestSampleKeys,
      },
      origin,
    )
    return () => {
      if (isolated) document.documentElement.lang = previous
      window.removeEventListener('message', receive)
    }
  }, [
    origin,
    mode,
    profileLocale,
    router,
    catalogs,
    pseudolocalization,
    localeSimulator,
    comparison,
    requestSampleKeys,
  ])
}
