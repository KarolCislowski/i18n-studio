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
}: Connection & { mode: string; profileLocale: string; pseudolocalization?: boolean }) {
  useLanguagePreview(origin, mode, profileLocale, catalogs, pseudolocalization)
  useEffect(() => connectStudio({ origin, locale, catalogs }), [origin, locale, catalogs])
  return null
}
