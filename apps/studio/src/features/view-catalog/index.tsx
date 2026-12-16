import { FileText } from 'lucide-react'
import type { ReactNode } from 'react'
import type { StudioView } from 'dev-i18n-studio'

export default function ViewCatalog({
  children,
  views,
  current,
  onOpen,
}: {
  children?: ReactNode
  views: StudioView[]
  current: string
  onOpen: (path: string) => void
}) {
  return (
    <nav aria-label="View catalog">
      {views.length > 0 && <h2>Views</h2>}
      {views.map(({ name, path }) => (
        <button
          key={path}
          className="view"
          aria-current={current === path ? 'page' : undefined}
          onClick={() => onOpen(path)}
        >
          <FileText />
          {name}
        </button>
      ))}
      {children}
    </nav>
  )
}
