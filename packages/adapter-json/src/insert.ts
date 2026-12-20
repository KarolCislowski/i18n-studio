import type { Node } from 'jsonc-parser'

// Insert at the end of the deepest existing object without serializing its siblings.
export function insertMessage(
  text: string,
  namespaces: Map<string, Node>,
  path: string[],
  value: string,
): string {
  const segments = [...path]
  let parent: Node | undefined
  let property = JSON.stringify(value)
  const fields: string[] = []
  while (segments.length) {
    const segment = segments.pop()
    fields.push(JSON.stringify(segment))
    parent = namespaces.get(segments.join('.'))
    if (parent) break
  }
  if (!parent) throw new Error('Missing catalog root.')
  const last = parent.children?.at(-1)
  const offset = last ? last.offset + last.length : parent.offset + 1
  const multiline = text.slice(parent.offset, parent.offset + parent.length).includes('\n')
  const newline = text.includes('\r\n') ? '\r\n' : '\n'
  const unit = text.match(/\n([ \t]+)"/)?.[1] ?? '  '
  const [name, content] = last?.children ?? []
  const compact =
    !multiline &&
    text[parent.offset + 1] === '"' &&
    name &&
    content &&
    text.slice(name.offset + name.length, content.offset) === ':'
  const indent = (depth: number) => (multiline ? newline + unit.repeat(depth) : compact ? '' : ' ')
  for (const [index, name] of fields.entries()) {
    const depth = path.length - index
    property = name + (compact ? ':' : ': ') + property
    if (index < fields.length - 1)
      property = '{' + indent(depth) + property + indent(depth - 1) + '}'
  }
  const addition =
    (last ? ',' : '') + indent(segments.length + 1) + property + (!last && !multiline ? ' ' : '')
  return text.slice(0, offset) + addition + text.slice(offset)
}

type Branch = { [key: string]: string | Branch }
type Patch = { start: number; end: number; text: string }

// Gather new siblings at their nearest existing namespace, then patch original offsets once.
export function patchMessages(
  text: string,
  catalog: { messages: Map<string, Node>; namespaces: Map<string, Node> },
  updates: [string[], string][],
) {
  const additions = new Map<Node, { branch: Branch; depth: number }>()
  const patches: Patch[] = []
  for (const [path, value] of updates) {
    const key = path.join('.')
    const message = catalog.messages.get(key)
    if (message) {
      patches.push({
        start: message.offset,
        end: message.offset + message.length,
        text: JSON.stringify(value),
      })
      continue
    }
    if (catalog.namespaces.has(key)) throw Error('Namespace conflict: ' + key)
    let depth = path.length - 1
    let parent: Node | undefined
    while (depth >= 0) {
      const prefix = path.slice(0, depth).join('.')
      if (catalog.messages.has(prefix)) throw Error('Message conflict: ' + prefix)
      parent = catalog.namespaces.get(prefix)
      if (parent) break
      depth--
    }
    if (!parent) throw Error('Missing catalog root.')
    const group = additions.get(parent) ?? { branch: Object.create(null) as Branch, depth }
    additions.set(parent, group)
    let branch = group.branch
    for (const part of path.slice(depth, -1)) {
      const child = branch[part] ?? (branch[part] = Object.create(null) as Branch)
      if (typeof child === 'string') throw Error('Message conflict: ' + key)
      branch = child
    }
    const leaf = path[path.length - 1]!
    if (Object.hasOwn(branch, leaf)) throw Error('Conflicting key: ' + key)
    branch[leaf] = value
  }
  const unit = text.match(/\n([ \t]+)"/)?.[1] ?? '  '
  const newline = text.includes('\r\n') ? '\r\n' : '\n'
  for (const [parent, { branch, depth }] of additions) {
    const last = parent.children?.at(-1)
    const start = last ? last.offset + last.length : parent.offset + 1
    const multiline =
      text.slice(parent.offset, parent.offset + parent.length).includes('\n') ||
      (!last && text.includes('\n'))
    const joined = JSON.stringify(branch, null, multiline ? unit : undefined)
      .slice(1, -1)
      .trimEnd()
    const body = joined.replaceAll('\n', newline + unit.repeat(depth))
    const ending =
      !last && multiline && !text.slice(start, parent.offset + parent.length).includes('\n')
        ? newline + unit.repeat(depth)
        : ''
    patches.push({ start, end: start, text: (last ? ',' : '') + body + ending })
  }
  let cursor = 0
  const chunks: string[] = []
  for (const patch of patches.sort((a, b) => a.start - b.start)) {
    chunks.push(text.slice(cursor, patch.start), patch.text)
    cursor = patch.end
  }
  return chunks.join('') + text.slice(cursor)
}
