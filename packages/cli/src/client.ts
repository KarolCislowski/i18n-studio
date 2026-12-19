'use client'
export { useRefreshMessages } from './refresh.js'
import { useEffect } from 'react'
import { connectStudio, type Connection } from './bridge.js'
import { useLanguagePreview } from './useLanguagePreview.js'
export function Inspection({
  origin,
  locale,
  mode,
  profileLocale,
  catalogs,
  renderedCatalog,
  pseudolocalization = false,
  localeSimulator = false,
  comparison = false,
  requestSampleKeys,
}: Connection & {
  mode: string
  profileLocale: string
  pseudolocalization?: boolean
  localeSimulator?: boolean
  comparison?: boolean
  requestSampleKeys?: string[]
}) {
  useLanguagePreview(
    origin,
    mode,
    profileLocale,
    catalogs,
    pseudolocalization,
    localeSimulator,
    comparison,
    requestSampleKeys,
  )
  useEffect(
    () => connectStudio({ origin, locale, catalogs, renderedCatalog }),
    [origin, locale, catalogs, renderedCatalog],
  )
  return null
}
