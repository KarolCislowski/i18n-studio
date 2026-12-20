import { parse } from 'csv-parse/browser/esm/sync'
import { parseTree, type Node, type ParseError } from 'jsonc-parser'
export type Pair = [string, string]
export const headings = ['key', 'translation']
function checked(rows: string[][]): Pair[] {
  const seen = new Set<string>()
  return rows.map((row) => {
    const [key, value] = row
    if (
      row.length !== 2 ||
      !key ||
      value === undefined ||
      key.split('.').some((p) => !p || ['__proto__', 'constructor', 'prototype'].includes(p))
    )
      throw Error('Expected a key and translation in each row.')
    if (seen.has(key)) throw Error('Duplicate key: ' + key)
    seen.add(key)
    return [key, value]
  })
}
export function readSheet(rows: string[][]) {
  const [header, ...data] = rows
  if (header?.length !== 2 || header.some((name, i) => name !== headings[i]))
    throw Error('Use two columns named key and translation.')
  return checked(data)
}
function jsonRows(text: string) {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { disallowComments: true })
  if (root?.type !== 'object' || errors.length) throw Error('Expected a JSON catalog.')
  const rows: string[][] = []
  function walk(node: Node, prefix: string) {
    const names = new Set<string>()
    for (const property of node.children ?? []) {
      const name = property.children?.[0]?.value
      const child = property.children?.[1]
      if (!child || typeof name !== 'string' || names.has(name))
        throw Error('Invalid or duplicate JSON key.')
      names.add(name)
      if (child.type === 'object') walk(child, prefix + name + '.')
      else if (child.type === 'string') rows.push([prefix + name, child.value])
      else throw Error('Expected text for ' + prefix + name)
    }
  }
  walk(root, '')
  return checked(rows)
}
const risky = /^(?:'|\s*[=+@\-＝＋－＠]|[\t\r\n])/
function quote(value: string) {
  return '"' + (risky.test(value) ? "'" : '') + value.replaceAll('"', '""') + '"'
}
export function decodeText(format: 'csv' | 'json', text: string) {
  if (format === 'json') return jsonRows(text.replace(/^\uFEFF/, ''))
  const rows: string[][] = parse(text, { bom: true, skip_empty_lines: true })
  return readSheet(
    rows.map((row) =>
      row.map((cell) => (cell.startsWith("'") && risky.test(cell.slice(1)) ? cell.slice(1) : cell)),
    ),
  )
}
export function encodeText(format: 'csv' | 'json', entries: string[][]) {
  const pairs = checked(entries)
  if (format === 'csv')
    return (
      '\uFEFF' + [headings, ...pairs].map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n'
    )
  const root = Object.create(null)
  for (const [key, value] of pairs) {
    const path = key.split('.')
    const leaf = path.pop()!
    let parent = root
    for (const part of path) {
      parent[part] ??= Object.create(null)
      parent = parent[part]
      if (typeof parent === 'string') throw Error('Conflicting key: ' + key)
    }
    if (Object.hasOwn(parent, leaf)) throw Error('Conflicting key: ' + key)
    parent[leaf] = value
  }
  return JSON.stringify(root, null, 2) + '\n'
}
