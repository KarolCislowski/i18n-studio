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
}: Connection & {
  mode: string
  profileLocale: string
  pseudolocalization?: boolean
  localeSimulator?: boolean
}) {
  useLanguagePreview(origin, mode, profileLocale, catalogs, pseudolocalization, localeSimulator)
  useEffect(() => connectStudio({ origin, locale, catalogs }), [origin, locale, catalogs])
  return null
}
