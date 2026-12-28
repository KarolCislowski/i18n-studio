import { useEffect, useState, type ReactNode } from 'react'
import { connectStudio } from './bridge.js'
import { isPreviewRequest, resolvePreview } from './preview.js'
import { useRefreshMessages } from './refresh.js'
import { studioWindow } from './studioWindow.js'

function readMode(key: string) {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

export function StudioPreview<M extends Record<string, unknown>>({
  origin,
  profileLocale,
  catalogs,
  children,
}: {
  origin: string
  profileLocale: string
  catalogs: Record<string, M>
  children: (locale: string, messages: M) => ReactNode
}) {
  const host = studioWindow()
  const params = new URLSearchParams(location.search).getAll('__i18nLanguage')
  const isolated = params.length > 0
  const key = 'dev-i18n-studio:' + origin
  const [requested, setRequested] = useState(() => (host && !isolated ? readMode(key) : null))
  const mode = resolvePreview(
    isolated ? (params.length === 1 ? params[0] : null) : requested,
    !!host,
    Object.keys(catalogs),
  )
  const locale = mode === 'profile' ? profileLocale : mode
  if (!Object.hasOwn(catalogs, locale)) throw Error('Missing messages for ' + locale)
  const messages = useRefreshMessages(origin, locale, catalogs[locale]!)
  useEffect(() => {
    if (!host) return
    function receive(event: MessageEvent<unknown>) {
      if (
        event.source !== host ||
        event.origin !== origin ||
        !isPreviewRequest(event.data, Object.keys(catalogs))
      )
        return
      const next = event.data.mode
      setRequested(next)
      try {
        if (next === 'profile') sessionStorage.removeItem(key)
        else sessionStorage.setItem(key, next)
      } catch {
        // Keep the override in memory when session storage is disabled.
      }
    }
    if (!isolated) window.addEventListener('message', receive)
    host.postMessage({ type: 'i18n:language', profileLocale, mode, comparison: true }, origin)
    return () => window.removeEventListener('message', receive)
  }, [host, origin, profileLocale, mode, catalogs, isolated, key])
  useEffect(
    () => connectStudio({ origin, locale, catalogs, renderedCatalog: messages }),
    [origin, locale, catalogs, messages],
  )
  return children(locale, messages)
}
