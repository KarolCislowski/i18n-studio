'use client'
import { useEffect } from 'react'
import { connectStudio, type Connection } from './bridge.js'
import { useLanguagePreview } from './useLanguagePreview.js'
export function Inspection({
  origin,
  locale,
  mode,
  profileLocale,
  catalogs,
  pseudolocalization = false,
  localeSimulator = false,
  comparison = false,
}: Connection & {
  mode: string
  profileLocale: string
  pseudolocalization?: boolean
  localeSimulator?: boolean
  comparison?: boolean
}) {
  useLanguagePreview(
    origin,
    mode,
    profileLocale,
    catalogs,
    pseudolocalization,
    localeSimulator,
    comparison,
  )
  useEffect(() => connectStudio({ origin, locale, catalogs }), [origin, locale, catalogs])
  return null
}
