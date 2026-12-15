import { useRef, useState, type ReactNode } from 'react'
import { ArrowUp, ArrowDown } from 'lucide-react'
import { serializeRichText, type RichPart, type Samples, type Variable } from '@i18n-studio/core'
import { VariableSamples } from '../../../shared/variables'
import './rich.css'

type PartsProps = { parts: RichPart[]; onChange: (parts: RichPart[]) => void; parent?: string }

function Parts({ parts, onChange, parent }: PartsProps) {
  const pendingFocus = useRef<{ index: number; offset: number } | null>(null)
  function focusMoved(index: number, offset: number) {
    return (button: HTMLButtonElement | null) => {
      if (
        button &&
        pendingFocus.current?.index === index &&
        pendingFocus.current.offset === offset
      ) {
        button.focus()
        pendingFocus.current = null
      }
    }
  }
  function move(index: number, offset: number) {
    const result = parts.slice()
    const [part] = result.splice(index, 1)
    if (!part) return
    const target = index + offset
    result.splice(target, 0, part)
    pendingFocus.current = {
      index: target,
      offset: target === 0 || target === parts.length - 1 ? -offset : offset,
    }
    onChange(result)
  }
  return (
    <div className="rich-parts">
      {parts.map((part, index) => {
        const name =
          part.kind === 'tag'
            ? part.name
            : part.kind === 'variable'
              ? part.variable.name
              : 'Text ' + (index + 1)
        function replace(next: RichPart) {
          onChange(parts.map((current, i) => (i === index ? next : current)))
        }
        const single = parts.length === 1 && parent && part.kind === 'text'
        return (
          <div className={single ? 'rich-single' : 'rich-part'} key={index}>
            {!single && (
              <div className="rich-heading">
                <span>{part.kind === 'variable' ? '{' + name + '}' : name}</span>
                {parts.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label={'Move ' + name + ' up'}
                      disabled={index === 0}
                      ref={focusMoved(index, -1)}
                      onClick={() => move(index, -1)}
                    >
                      <ArrowUp />
                    </button>
                    <button
                      type="button"
                      aria-label={'Move ' + name + ' down'}
                      disabled={index === parts.length - 1}
                      ref={focusMoved(index, 1)}
                      onClick={() => move(index, 1)}
                    >
                      <ArrowDown />
                    </button>
                  </>
                )}
              </div>
            )}
            {part.kind === 'text' && (
              <textarea
                rows={1}
                aria-label={single ? 'Text in ' + parent : name}
                value={part.value}
                onChange={(event) => replace({ kind: 'text', value: event.target.value })}
              />
            )}
            {part.kind === 'tag' && (
              <Parts
                parts={part.children}
                parent={part.name}
                onChange={(children) => replace({ ...part, children })}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
function argumentsOf(parts: RichPart[]): Variable[] {
  const found = new Map<string, Variable>()
  function visit(items: RichPart[]) {
    for (const part of items) {
      if (part.kind === 'tag') visit(part.children)
      if (part.kind === 'variable') found.set(part.variable.name, part.variable)
    }
  }
  visit(parts)
  return [...found.values()]
}

function preview(parts: RichPart[], samples: Samples, locale: string): ReactNode {
  return parts.map((part, index) => {
    if (part.kind === 'text') return part.value
    if (part.kind === 'variable') {
      const { name, type } = part.variable
      const value = Object.hasOwn(samples, name) ? samples[name] : undefined
      if (!value?.trim()) return <mark key={index}>{'{' + name + '}'}</mark>
      return type === 'number' && Number.isFinite(Number(value))
        ? new Intl.NumberFormat(locale).format(Number(value))
        : value
    }
    return (
      <span key={index} data-part={part.name} title={part.name}>
        {preview(part.children, samples, locale)}
      </span>
    )
  })
}

type Props = {
  initial: RichPart[]
  locale: string
  samples: Samples
  onSamples: (samples: Samples) => void
  onChange: (value: string) => void
}
export default function RichTextEditor({ initial, locale, samples, onSamples, onChange }: Props) {
  const [parts, setParts] = useState(initial)
  return (
    <>
      <div
        className="rich-preview"
        role="group"
        aria-label="Rich text preview"
        lang={locale}
        dir="auto"
      >
        {preview(parts, samples, locale)}
      </div>
      <VariableSamples variables={argumentsOf(parts)} samples={samples} onChange={onSamples} />
      <Parts
        parts={parts}
        onChange={(next) => {
          setParts(next)
          onChange(serializeRichText(next))
        }}
      />
    </>
  )
}
