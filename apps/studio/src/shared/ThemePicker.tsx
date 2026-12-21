import { useLayoutEffect, useState } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import './theme.css'

const storageKey = 'i18n-studio.theme'
type Theme = 'system' | 'light' | 'dark'

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // Storage can be disabled in an embedded browser.
  }
  return 'system'
}

export default function ThemePicker() {
  const [theme, setTheme] = useState(readTheme)
  const Icon = { system: Monitor, light: Sun, dark: Moon }[theme]

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function changeTheme(value: string) {
    if (value !== 'system' && value !== 'light' && value !== 'dark') return
    setTheme(value)
    try {
      localStorage.setItem(storageKey, value)
    } catch {
      // Keep the selection for this page even when persistence is unavailable.
    }
  }

  return (
    <label className="studio-theme" title="Studio theme">
      <Icon aria-hidden="true" />
      <select
        aria-label="Studio theme"
        value={theme}
        onChange={(event) => changeTheme(event.target.value)}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  )
}
