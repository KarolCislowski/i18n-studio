import { Plus } from 'lucide-react'

export function HardcodedText({
  texts,
  onAdd,
}: {
  texts: string[]
  onAdd: (text: string) => void
}) {
  if (!texts.length) return null
  return (
    <div className="static-copy" role="region" aria-label="Hardcoded text">
      <h2>
        Hardcoded text <span>{texts.length}</span>
      </h2>
      {texts.map((text) => (
        <button
          type="button"
          key={text}
          title="Create a translation key"
          onClick={() => onAdd(text)}
        >
          <Plus />
          <span>{text}</span>
        </button>
      ))}
    </div>
  )
}
