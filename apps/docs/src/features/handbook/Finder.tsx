import { useState, type RefObject } from 'react'
import { Search, X } from 'lucide-react'
import { pages, type Article } from './catalog'
import { Icon } from './Icon'
export function Finder({ dialog }: { dialog: RefObject<HTMLDialogElement | null> }) {
  const [query, change] = useState('')
  const [index, select] = useState(0)
  const q = query.toLowerCase().trim()
  const results = pages.filter((a) =>
    [a.title, a.keywords, a.description, a.group, ...a.sections.flatMap((s) => [s.title, s.text])]
      .join(' ')
      .toLowerCase()
      .includes(q),
  )
  function weight(article: Article) {
    const title = article.title.toLowerCase()
    if (title.startsWith(q)) return 0
    if (title.includes(q)) return 1
    return article.keywords?.toLowerCase().includes(q) ? 2 : 3
  }
  results.sort((a, b) => weight(a) - weight(b))
  return (
    <dialog
      className="finder"
      aria-label="Search documentation"
      ref={dialog}
      onClose={() => {
        change('')
        select(0)
      }}
    >
      <div className="field">
        <Search />
        <input
          autoFocus
          aria-label="Search docs"
          type="search"
          placeholder="Search docs..."
          value={query}
          onChange={(e) => {
            change(e.target.value)
            select(0)
            dialog.current?.querySelector('.results')?.scrollTo(0, 0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[index]) {
              location.assign(results[index].path)
              dialog.current?.close()
            }
            if (!results.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return
            e.preventDefault()
            const next =
              (index + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length
            select(next)
            document.getElementById('match-' + next)?.scrollIntoView({ block: 'nearest' })
          }}
        />
        <button
          className="square"
          aria-label="Close search"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </div>
      <div className="results">
        {!results.length && <p>No results found</p>}
        {results.map((a, i) => (
          <a key={a.path} id={'match-' + i} href={a.path} className={index === i ? 'chosen' : ''}>
            <Icon name={a.icon} />
            {a.title}
            <small>{a.group}</small>
          </a>
        ))}
      </div>
      <span className="sr" role="status">
        {results[index]?.title ?? 'No matching pages'}
      </span>
    </dialog>
  )
}
