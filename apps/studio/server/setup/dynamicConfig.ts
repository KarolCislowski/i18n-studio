import type { Expression, SourceFile } from 'typescript'
import { parser, contains } from './sourceEdits'

const extraKeys = new Set([
  'assetPrefix',
  'distDir',
  'agentRules',
  'cacheHandler',
  'outputFileTracingRoot',
  'experimental',
  'generateBuildId',
  'rewrites',
  'headers',
])

export function dynamicExport(file: SourceFile, keys: Set<string>) {
  const ts = parser()
  const statements = [...file.statements]
  const last = statements.pop()
  if (!last) return
  let value: Expression
  if (
    ts.isExportAssignment(last) &&
    !last.isExportEquals &&
    last.getText().startsWith('export default ')
  )
    value = last.expression
  else if (
    ts.isExpressionStatement(last) &&
    ts.isBinaryExpression(last.expression) &&
    last.expression.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
    last.expression.left.getText() === 'module.exports' &&
    last.getText().startsWith('module.exports = ')
  )
    value = last.expression.right
  else return
  const bindings = new Map<string, Expression>()
  for (const row of statements) {
    if (contains(row, (node) => ts.isIdentifier(node) && ['exports', 'module'].includes(node.text)))
      return
    if (ts.isImportDeclaration(row) || ts.isFunctionDeclaration(row)) continue
    if (!ts.isVariableStatement(row) || !(row.declarationList.flags & ts.NodeFlags.Const)) return
    for (const declaration of row.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.initializer) {
        if (bindings.has(declaration.name.text)) return
        bindings.set(declaration.name.text, declaration.initializer)
      }
    }
  }
  while (ts.isCallExpression(value)) {
    if (
      !ts.isIdentifier(value.expression) ||
      value.arguments.length !== 1 ||
      value.questionDotToken
    )
      return
    const factory = bindings.get(value.expression.text)
    if (!factory || !ts.isCallExpression(factory) || !ts.isCallExpression(factory.expression))
      return
    const load = factory.expression
    const name = load.arguments[0]
    if (
      load.expression.getText() !== 'require' ||
      load.arguments.length !== 1 ||
      !name ||
      !ts.isStringLiteral(name) ||
      name.text !== '@next/bundle-analyzer'
    )
      return
    value = value.arguments[0]!
  }
  if (!ts.isIdentifier(value)) return
  const settings = bindings.get(value.text)
  if (!settings || !ts.isObjectLiteralExpression(settings)) return
  function output(expr: Expression): boolean {
    if (ts.isConditionalExpression(expr)) return output(expr.whenTrue) && output(expr.whenFalse)
    return (
      (ts.isStringLiteral(expr) && expr.text === 'standalone') || expr.getText() === 'undefined'
    )
  }
  for (const field of settings.properties) {
    if (
      !ts.isPropertyAssignment(field) ||
      (!ts.isIdentifier(field.name) && !ts.isStringLiteral(field.name))
    )
      return
    const key = field.name.text
    if (!keys.has(key) && !extraKeys.has(key)) return
    if (key === 'output' && !output(field.initializer)) return
    if (
      key === 'experimental' &&
      (!ts.isObjectLiteralExpression(field.initializer) ||
        field.initializer.properties.some(
          (item) =>
            !ts.isPropertyAssignment(item) || item.name.getText() !== 'optimizePackageImports',
        ))
    )
      return
  }
  return last.getStart()
}
