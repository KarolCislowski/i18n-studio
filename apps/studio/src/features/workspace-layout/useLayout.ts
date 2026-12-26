import { usePeek } from './usePeek'
import { useEffect, useState, type CSSProperties } from 'react'

type Preferences = {
  compact: boolean
  left: boolean
  right: boolean
  catalog?: number
  inspector?: number
}

const defaults: Preferences = { compact: false, left: true, right: true }

function read(key: string): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved) return defaults
    return {
      compact: saved.compact === true,
      left: saved.left !== false,
      right: saved.right !== false,
      catalog: Number.isInteger(saved.catalog) ? saved.catalog : undefined,
      inspector: Number.isInteger(saved.inspector) ? saved.inspector : undefined,
    }
  } catch {
    return defaults
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, Math.round(value)))
}

export function useLayout(catalogOnly: boolean) {
  const peek = usePeek(catalogOnly)
  const key = catalogOnly ? 'i18n-studio.catalog-layout' : 'i18n-studio.layout'
  const [prefs, setPrefs] = useState(() => read(key))
  const [width, setWidth] = useState(window.innerWidth)
  useEffect(() => {
    const resize = () => setWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(prefs))
    } catch {
      // Layout changes still work for this session.
    }
  }, [key, prefs])

  function update(patch: Partial<Preferences>) {
    setPrefs((previous) => ({ ...previous, ...patch }))
  }
  // Split spare space evenly so restoring either panel leaves room for the preview.
  const spare = Math.max(0, Math.floor((width - 400 - 218 - 288) / 2))
  function panel(name: 'catalog' | 'inspector', min: number, max: number, initial: number) {
    const value = clamp(prefs[name] ?? initial, min, max)
    return {
      name,
      min,
      max,
      value,
      resize: (size: number) => update({ [name]: clamp(size, min, max) }),
    }
  }
  const catalog = catalogOnly
    ? panel('catalog', 218, 520, Math.min(width, 1120) * 0.36)
    : panel('catalog', 218, Math.min(480, 218 + spare), Math.min(286, width * 0.19))
  const inspector = panel('inspector', 288, Math.min(560, 288 + spare), Math.min(390, width * 0.24))
  return {
    ...peek,
    left: catalogOnly || prefs.left,
    right: catalogOnly || prefs.right,
    compact: prefs.compact,
    catalog,
    inspector,
    style: {
      '--catalog-width': catalog.value + 'px',
      '--inspector-width': inspector.value + 'px',
    } as CSSProperties,
    update,
    reset: () => setPrefs(defaults),
  }
}

export type Layout = ReturnType<typeof useLayout>
