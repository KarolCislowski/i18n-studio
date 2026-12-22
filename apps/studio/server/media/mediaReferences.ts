import ts from 'typescript'
import { localProgram } from '../../../../packages/cli/src/jsx'

const factories = new Set(['localizedMedia', 'useLocalizedMedia', 'getLocalizedMedia'])
export function mediaReferences(path: string, text: string) {
  const refs: { key?: string; line: number }[] = []
  if (!/localizedMedia/i.test(text)) return refs
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true)
  const program = localProgram(file)
  if (program.getSyntacticDiagnostics(file).length) throw Error('Cannot parse media references.')
  const checker = program.getTypeChecker()
  function lookup(node: ts.Expression, depth = 0): boolean {
    if (depth > 16) return false
    if (ts.isAwaitExpression(node) || ts.isParenthesizedExpression(node))
      return lookup(node.expression, depth + 1)
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const factory = node.expression
      const declaration = checker.getSymbolAtLocation(factory)?.declarations?.[0]
      if (declaration && ts.isImportSpecifier(declaration))
        return factories.has(declaration.propertyName?.text ?? factory.text)
      return !declaration && factories.has(factory.text)
    }
    if (!ts.isIdentifier(node)) return false
    const binding = checker.getSymbolAtLocation(node)?.valueDeclaration
    return (
      !!binding &&
      ts.isVariableDeclaration(binding) &&
      !!binding.initializer &&
      lookup(binding.initializer, depth + 1)
    )
  }
  function visit(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const target =
        ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'details'
          ? node.expression.expression
          : node.expression
      if (lookup(target)) {
        const arg = node.arguments[0]
        refs.push({
          line: file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1,
          ...(arg && ts.isStringLiteralLike(arg) ? { key: arg.text } : {}),
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return refs
}
