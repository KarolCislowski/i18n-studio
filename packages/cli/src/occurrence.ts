import { createHash } from 'node:crypto'
import ts from 'typescript'

// Use syntax positions rather than byte offsets so comments and blank lines can move.
export function occurrenceIds(path: string) {
  const positions = new WeakMap<ts.Node, number>()
  return (node: ts.Node) => {
    const parts: (string | number)[] = [path, node.getText()]
    for (let current = node; current.parent; current = current.parent) {
      const parent = current.parent
      if (ts.isJsxElement(parent)) parts.push(parent.openingElement.tagName.getText())
      if (!positions.has(current)) {
        let index = 0
        ts.forEachChild(parent, (child) => {
          positions.set(child, index++)
        })
      }
      parts.push(ts.SyntaxKind[parent.kind], positions.get(current) ?? -1)
    }
    return createHash('sha256').update(JSON.stringify(parts)).digest('hex')
  }
}
