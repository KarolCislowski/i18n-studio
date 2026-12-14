import type { MouseEventHandler } from 'react'
export const playgroundOrigin = import.meta.env.VITE_PLAYGROUND_ORIGIN ?? 'http://localhost:3000'

export default function ViewCatalog({ onOpen }: { onOpen?: MouseEventHandler<HTMLAnchorElement> }) {
  return (
    <>
      <small>PLAYGROUND / NEXT.JS</small>
      <h1>Views</h1>
      <a
        href={playgroundOrigin + '/checkout'}
        onClick={onOpen}
        target="_blank"
        rel="noopener noreferrer"
      >
        <div>
          <strong>Checkout</strong>
          <code>/checkout</code>
        </div>
        <span>Open view ↗</span>
      </a>
    </>
  )
}
