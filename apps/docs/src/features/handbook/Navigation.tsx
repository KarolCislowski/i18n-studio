'use client'
import { useEffect, useRef, useState } from 'react'
import { Menu, Moon, Sun, Search, X, ArrowUpRight, Languages } from 'lucide-react'
import { menu as docs, top, learn, lessons } from './catalog'
import { Icon } from './Icon'
import { Finder } from './Finder'

function Theme() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    function sync() {
      setDark(getComputedStyle(document.documentElement).colorScheme === 'dark')
    }
    sync()
    system.addEventListener('change', sync)
    return () => system.removeEventListener('change', sync)
  }, [])
  function toggle() {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    setDark(!dark)
    try {
      localStorage.setItem('docs-theme', theme)
    } catch {
      /* The current page still reflects the choice. */
    }
  }
  return (
    <button
      className="square"
      onClick={toggle}
      aria-label={dark ? 'Use light theme' : 'Use dark theme'}
    >
      {dark ? <Sun /> : <Moon />}
    </button>
  )
}
function Tabs({ path }: { path: string }) {
  return (
    <nav className="tabs" aria-label="Main">
      {top.map((item) => (
        <a
          key={item.path}
          href={item.path}
          aria-current={path.startsWith(item.path) ? 'page' : undefined}
        >
          {item.title}
        </a>
      ))}
    </nav>
  )
}
function revealArticle(container: HTMLElement | null) {
  container?.querySelector('.side a[aria-current="page"]')?.scrollIntoView({ block: 'nearest' })
}
export function Side({ path }: { path: string }) {
  const menu = path.startsWith(learn.path) ? [learn, ...lessons] : docs
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    revealArticle(nav.current)
  }, [path])
  return (
    <nav ref={nav} aria-label="Documentation" className="side">
      {Array.from(new Set(menu.map((a) => a.group))).map((group) => (
        <div key={group}>
          <h2>{group}</h2>
          {menu
            .filter((a) => a.group === group)
            .map((a) => (
              <a href={a.path} key={a.path} aria-current={path === a.path ? 'page' : undefined}>
                <Icon name={a.icon} />
                {a.title}
              </a>
            ))}
        </div>
      ))}
      <a className="external" href="https://www.npmjs.com/package/dev-i18n-studio">
        npm package <ArrowUpRight size={15} />
      </a>
    </nav>
  )
}
export function Header({ path }: { path: string }) {
  const drawer = useRef<HTMLDialogElement>(null)
  const search = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        drawer.current?.close()
        search.current?.showModal()
      }
    }
    document.addEventListener('keydown', shortcut)
    return () => document.removeEventListener('keydown', shortcut)
  }, [])
  return (
    <header>
      <div className="bar">
        <button
          className="square hamburger"
          aria-label="Open navigation"
          onClick={() => {
            drawer.current?.showModal()
            revealArticle(drawer.current)
          }}
        >
          <Menu />
        </button>
        <a href="/" className="brand">
          <span>
            <Languages size={22} />
          </span>
          i18n Studio
        </a>
        <Tabs path={path} />
        <button
          className="trigger"
          onClick={() => search.current?.showModal()}
          aria-keyshortcuts="Control+k Meta+k"
        >
          <Search size={17} />
          <span>Search docs...</span>
          <kbd>Ctrl K</kbd>
        </button>
        <a
          className="square github"
          aria-label="GitHub"
          href="https://github.com/KarolCislowski/i18n-studio"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.57.1.78-.25.78-.55v-2.14c-3.2.7-3.87-1.36-3.87-1.36-.52-1.34-1.28-1.69-1.28-1.69-1.04-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.02 1.76 2.69 1.25 3.34.95.1-.74.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.64 1.59.24 2.76.12 3.05a4.47 4.47 0 0 1 1.19 3.09c0 4.42-2.69 5.39-5.25 5.68.42.36.78 1.06.78 2.14v3.16c0 .31.2.66.79.55A11.5 11.5 0 0 0 12 .7Z" />
          </svg>
        </a>
        <Theme />
      </div>
      <dialog className="drawer" aria-label="Navigation" ref={drawer}>
        <button
          className="square close"
          aria-label="Close navigation"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
        <Tabs path={path} />
        <Side path={path} />
      </dialog>
      <Finder dialog={search} />
    </header>
  )
}
