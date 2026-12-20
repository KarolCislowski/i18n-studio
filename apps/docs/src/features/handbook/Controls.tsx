'use client'
import { useEffect, useRef, useState } from 'react'
import { Check, Copy, Maximize2, X } from 'lucide-react'
import type { Article } from './catalog'
export function Commands() {
  const tools = [
    ['npm', 'npm install -D dev-i18n-studio', 'npm exec --no -- dev-i18n-studio init'],
    ['Yarn', 'yarn add -D dev-i18n-studio', 'yarn dev-i18n-studio init'],
    ['pnpm', 'pnpm add -D dev-i18n-studio', 'pnpm exec dev-i18n-studio init'],
  ] as const
  const [tool, set] = useState<(typeof tools)[number]>(tools[0])
  return (
    <>
      <div className="tools">
        {tools.map((t) => (
          <button key={t[0]} aria-pressed={tool[0] === t[0]} onClick={() => set(t)}>
            {t[0]}
          </button>
        ))}
      </div>
      <Command key={tool[1]} value={tool[1]} />
      <Command key={tool[2]} value={tool[2]} />
    </>
  )
}
function Command({ value }: { value: string }) {
  const [status, set] = useState('')
  return (
    <div className="command">
      <code>
        <span aria-hidden="true">$ </span>
        {value}
      </code>
      <button
        className="square"
        aria-label="Copy command"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value)
            set('Copied')
          } catch {
            set('Select text to copy')
          }
        }}
      >
        {status === 'Copied' ? <Check /> : <Copy />}
      </button>
      <small role="status">{status}</small>
    </div>
  )
}
export function Art() {
  const zoom = useRef<HTMLDialogElement>(null)
  const image = (
    <img
      width="840"
      height="292"
      src="/languages.svg"
      alt="A stack of translation layers surrounded by greetings in four languages"
    />
  )
  return (
    <>
      <button
        className="art"
        aria-label="Enlarge illustration"
        onClick={() => zoom.current?.showModal()}
      >
        {image}
        <Maximize2 size={16} />
      </button>
      <dialog className="zoom" aria-label="Translation layers" ref={zoom}>
        <button
          className="square close"
          aria-label="Close illustration"
          onClick={() => zoom.current?.close()}
        >
          <X />
        </button>
        {image}
      </dialog>
    </>
  )
}
export function Outline({ items }: { items: Article['sections'] }) {
  const [current, mark] = useState('overview')
  useEffect(() => {
    function sync() {
      let active = 'overview'
      for (const { id } of items)
        if ((document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 120)
          active = id
      if (
        window.scrollY > 0 &&
        window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2
      )
        active = location.hash.slice(1) || items.at(-1)?.id || active
      mark(active)
    }
    sync()
    window.addEventListener('scroll', sync)
    window.addEventListener('hashchange', sync)
    return () => {
      window.removeEventListener('scroll', sync)
      window.removeEventListener('hashchange', sync)
    }
  }, [items])
  return (
    <nav aria-label="On this page">
      {[{ id: 'overview', title: 'Overview' }, ...items].map((s) => (
        <a key={s.id} aria-current={current === s.id ? 'location' : undefined} href={'#' + s.id}>
          {s.title}
        </a>
      ))}
    </nav>
  )
}
