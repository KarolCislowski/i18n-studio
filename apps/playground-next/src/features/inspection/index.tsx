'use client'

import type { PreviewMode } from '../../shared/i18n/preview'
import { useLanguagePreview } from './useLanguagePreview'
import { useEffect, useState } from 'react'
import pl from '../../shared/i18n/pl.json'
import sv from '../../shared/i18n/sv.json'
import './inspection.css'

const catalogs = { pl, sv }

function readValues(key: string) {
  const values: Record<string, string> = {}
  for (const [locale, messages] of Object.entries(catalogs)) {
    let value: unknown = messages
    for (const part of key.split('.')) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, part)) return
      value = Reflect.get(value, part)
    }
    if (typeof value !== 'string') return
    values[locale] = value
  }
  return values
}

export default function Inspection({
  origin,
  mode,
  profileLocale,
  locale,
}: {
  origin: string
  mode: PreviewMode
  profileLocale: keyof typeof catalogs
  locale: keyof typeof catalogs
}) {
  useLanguagePreview(origin, mode, profileLocale)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setReady(Boolean(window.opener))
  }, [])
  const [active, setActive] = useState(false)
  const [selected, setSelected] = useState('')
  useEffect(() => {
    if (!active) return
    function select(event: MouseEvent) {
      const target = event.target
      if (!(target instanceof Element)) return
      const key = target.closest<HTMLElement>('[data-i18n-key]')?.dataset.i18nKey
      if (!key) return
      event.preventDefault()
      event.stopPropagation()
      window.opener?.postMessage(
        { type: 'i18n:select', locale, key, values: readValues(key) },
        origin,
      )
      setSelected(key)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') setActive(false)
    }
    document.body.classList.add('inspecting')
    document.addEventListener('click', select, true)
    document.addEventListener('keydown', escape)
    return () => {
      document.body.classList.remove('inspecting')
      document.removeEventListener('click', select, true)
      document.removeEventListener('keydown', escape)
    }
  }, [active, origin, locale])

  return !ready ? (
    <aside lang="en" className="inspection">
      Open Checkout from Studio to inspect labels.
    </aside>
  ) : (
    <aside className="inspection" lang="en">
      <button
        aria-pressed={active}
        onClick={() => {
          setActive(!active)
          setSelected('')
        }}
      >
        Inspect translations
      </button>
      {active && <output>{selected || 'Select a label'} · Esc to exit</output>}
    </aside>
  )
}
