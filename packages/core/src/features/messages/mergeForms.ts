import { optionRanges } from './optionRanges.js'
import { parse, TYPE, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'

export type FormChoice = 'file' | 'draft'
export type FormConflict = { id: string; file: string | undefined; draft: string | undefined }
export type FormMerge = { value: string; conflicts: FormConflict[] }

type Fragment = { source: string; nodes: MessageFormatElement[] }
type Form = Fragment & { value: string; opening: string; separator: string | undefined }
function readForms({ source, nodes }: Fragment) {
  const [node] = nodes
  if (nodes.length !== 1 || !node || (node.type !== TYPE.select && node.type !== TYPE.plural))
    return null
  const options = optionRanges(source, node)
  const first = options[0]
  if (!first || !node.location) return null
  const forms = new Map<string, Form>()
  let cursor = first.start
  for (const { name: selector, start: begin, open, end, children: nodes } of options) {
    forms.set(selector, {
      source,
      nodes,
      value: source.slice(open + 1, end - 1),
      opening: source.slice(begin, open + 1),
      separator: forms.size ? source.slice(cursor, begin) : undefined,
    })
    cursor = end
  }
  return {
    argument: node.value,
    kind: node.type === TYPE.select ? 'select' : node.pluralType,
    offset: node.type === TYPE.plural ? node.offset : 0,
    prefix: source.slice(node.location.start.offset, first.start),
    suffix: source.slice(cursor, node.location.end.offset),
    forms,
  }
}

function fragment(source: string): Fragment {
  return { source, nodes: parse(source, { captureLocation: true }) }
}

export function mergeForms(
  original: string,
  file: string,
  draft: string,
  choices: ReadonlyMap<string, FormChoice> = new Map(),
): FormMerge | null {
  const conflicts: FormConflict[] = []
  function resolve(
    base: Form | undefined,
    saved: Form | undefined,
    local: Form | undefined,
    id: string,
  ): string | undefined {
    if (saved?.value === local?.value || local?.value === base?.value) return saved?.value
    if (saved?.value === base?.value) return local?.value
    if (base && saved && local) {
      const nested = combine(base, saved, local, id + ' / ')
      if (nested !== null) return nested
    }
    conflicts.push({ id, file: saved?.value, draft: local?.value })
    return choices.get(id) === 'file' ? saved?.value : local?.value
  }

  function combine(
    original: Fragment,
    file: Fragment,
    draft: Fragment,
    path: string,
  ): string | null {
    const base = readForms(original),
      saved = readForms(file),
      local = readForms(draft)
    if (!base || !saved || !local) return null
    if (
      [saved, local].some(
        (item) =>
          item.argument !== base.argument || item.kind !== base.kind || item.offset !== base.offset,
      )
    )
      return null
    // Retain the file's order and insert draft-only selectors before the fallback.
    const order = [...saved.forms.keys()]
    const additions = [...local.forms.keys()].filter((name) => !saved.forms.has(name))
    order.splice(order.indexOf('other'), 0, ...additions)
    const chunks: string[] = []
    for (const name of order) {
      const left = saved.forms.get(name),
        right = local.forms.get(name)
      const form = left ?? right
      const value = resolve(base.forms.get(name), left, right, path + name)
      if (!form || value === undefined) continue
      const separator = chunks.length ? (form.separator ?? ' ') : ''
      chunks.push(separator + form.opening + value + '}')
    }
    return saved.prefix + chunks.join('') + saved.suffix
  }

  try {
    const value = combine(fragment(original), fragment(file), fragment(draft), '')
    return value === null ? null : { value, conflicts }
  } catch {
    return null
  }
}
