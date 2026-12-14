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
}: Connection & { mode: string; profileLocale: string }) {
  useLanguagePreview(origin, mode, profileLocale, catalogs)
  useEffect(() => connectStudio({ origin, locale, catalogs }), [origin, locale, catalogs])
  return null
}
