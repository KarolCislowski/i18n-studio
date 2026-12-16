import { createRequire } from 'node:module'
import type { Node, SourceFile } from 'typescript'

export function parser() {
  return createRequire(import.meta.url)('typescript') as typeof import('typescript')
}

export function parse(source: string, path: string) {
  const ts = parser()
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  if ((file as SourceFile & { parseDiagnostics: unknown[] }).parseDiagnostics.length)
    throw Error('Invalid TypeScript')
  return file
}

export function contains(node: Node, test: (child: Node) => boolean): boolean {
  return test(node) || !!node.forEachChild((child) => contains(child, test))
}

export type Edit = { start: number; end: number; text: string }
export function insert(start: number, text: string): Edit {
  return { start, end: start, text }
}

export function editSource(source: string, edits: Edit[]) {
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  let result = source
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, start) + text.replace(/\r?\n/g, newline) + result.slice(end)
  }
  return result
}
