import { FileText } from 'lucide-react'
import type { ReactNode } from 'react'

export default function ViewCatalog({
  children,
  onOpen,
}: {
  children?: ReactNode
  onOpen: () => void
}) {
  return (
    <nav aria-label="View catalog">
      <h2>Views</h2>
      <button className="view" aria-current="page" onClick={onOpen}>
        <FileText />
        Checkout
      </button>
      {children}
    </nav>
  )
}
