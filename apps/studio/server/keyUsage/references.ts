import ts from 'typescript'
import { localProgram, namespaceOf, translatorFactory } from '../../../../packages/cli/src/jsx'
import { copyContext } from '../setup/copyContext'

type Location = { path: string; component: string | undefined; line: number; column: number }
export type Reference = Location & ({ key: string; raw: boolean } | { prefix: string })

export function references(path: string, source: string) {
  const found: Reference[] = []
  if (!source.includes('next-intl')) return found
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const program = localProgram(file)
  if (program.getSyntacticDiagnostics(file).length) throw Error('Cannot parse source file.')
  const checker = program.getTypeChecker()
  function record(node: ts.Expression, namespace: string | undefined) {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart())
    const location = {
      path,
      line: line + 1,
      column: character + 1,
      component: copyContext(node).component,
    }
    const parent = node.parent
    const target =
      ts.isPropertyAccessExpression(parent) &&
      parent.expression === node &&
      ['rich', 'markup', 'raw', 'has'].includes(parent.name.text)
        ? parent
        : node
    const call = target.parent
    const arg =
      ts.isCallExpression(call) && call.expression === target ? call.arguments[0] : undefined
    const base = namespace ? namespace + '.' : ''
    if (namespace !== undefined && arg && ts.isStringLiteralLike(arg)) {
      found.push({
        ...location,
        key: base + arg.text,
        raw: ts.isPropertyAccessExpression(target) && target.name.text === 'raw',
      })
    } else {
      const head =
        namespace !== undefined && arg && ts.isTemplateExpression(arg) ? arg.head.text : ''
      found.push({ ...location, prefix: base + head })
    }
  }
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node) && translatorFactory(node, checker)) {
      const value = ts.isAwaitExpression(node.parent) ? node.parent : node
      const declaration = value.parent
      if (!ts.isVariableDeclaration(declaration) || !ts.isIdentifier(declaration.name)) {
        record(value, namespaceOf(node, checker))
      }
    }
    if (ts.isIdentifier(node)) {
      const binding = checker.getSymbolAtLocation(node)?.valueDeclaration
      if (binding && ts.isVariableDeclaration(binding) && binding.name !== node) {
        const init = binding.initializer
        const factory = init && ts.isAwaitExpression(init) ? init.expression : init
        if (factory && ts.isCallExpression(factory) && translatorFactory(factory, checker)) {
          const stable =
            ts.isVariableDeclarationList(binding.parent) &&
            Boolean(binding.parent.flags & ts.NodeFlags.Const)
          record(node, stable ? namespaceOf(factory, checker) : undefined)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}
