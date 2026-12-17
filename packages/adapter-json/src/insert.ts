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
