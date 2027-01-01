import ts from 'typescript'
import { localProgram } from '../../../../packages/cli/src/jsx'
import { copyContext } from '../setup/copyContext'
import { nativeResolver, type NativeSettings } from '../../../../packages/cli/src/i18nextReferences'
export type { NativeSettings }
export type NativeReference = {
  path: string
  line: number
  column: number
  component: string | undefined
  kind: 't' | 'Trans'
  namespace?: string
  key?: string
  reason?: string
}

export function nativeReferences(path: string, source: string, settings: NativeSettings) {
  const references: NativeReference[] = []
  const ranges: { start: number; end: number }[] = []
  if (!source.includes('react-i18next')) return { references, ranges }
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const resolve = nativeResolver(file, localProgram(file).getTypeChecker(), settings)
  function visit(node: ts.Node) {
    const entry = resolve(node)
    if (entry) {
      const { line, character } = file.getLineAndCharacterOfPosition(node.getStart())
      references.push({
        path,
        line: line + 1,
        column: character + 1,
        component: copyContext(node).component,
        ...entry,
      })
      if (ts.isJsxOpeningElement(node))
        ranges.push({ start: node.end, end: node.parent.closingElement.getStart() })
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return { references, ranges }
}
