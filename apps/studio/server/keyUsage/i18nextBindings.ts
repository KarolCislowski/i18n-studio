import ts from 'typescript'

type Binding =
  | 'ambiguous'
  | 'module'
  | 'useTranslation'
  | 'Trans'
  | { type: 'result' | 'translator'; hook: ts.CallExpression }

export function i18nextBindings(file: ts.SourceFile, checker: ts.TypeChecker) {
  const imports = new Map<ts.Symbol, Binding>()
  function register(name: ts.Identifier, kind: string) {
    const symbol = checker.getSymbolAtLocation(name)
    if (symbol && (kind === 'module' || kind === 'useTranslation' || kind === 'Trans'))
      imports.set(symbol, kind)
  }
  for (const statement of file.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== 'react-i18next' ||
      statement.importClause?.isTypeOnly
    )
      continue
    const bindings = statement.importClause?.namedBindings
    if (!bindings) continue
    if (ts.isNamespaceImport(bindings)) register(bindings.name, 'module')
    else
      for (const spec of bindings.elements)
        if (!spec.isTypeOnly) register(spec.name, (spec.propertyName ?? spec.name).text)
  }
  function member(base: Binding | undefined, key: string): Binding | undefined {
    if (base === 'module' && (key === 'useTranslation' || key === 'Trans')) return key
    if (typeof base === 'object' && base.type === 'result' && (key === 't' || key === '0'))
      return { type: 'translator', hook: base.hook }
  }
  function translator(value: Binding | undefined) {
    return value === 'ambiguous' || (typeof value === 'object' && value.type === 'translator')
  }
  function resolve(node: ts.Expression, depth = 0, budget = { left: 32 }): Binding | undefined {
    if (depth > 16 || --budget.left < 0) return
    const next = (expr: ts.Expression) => resolve(expr, depth + 1, budget)
    if (ts.isConditionalExpression(node)) {
      if (translator(next(node.whenTrue)) || translator(next(node.whenFalse))) return 'ambiguous'
      return
    }
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isNonNullExpression(node)
    )
      return next(node.expression)
    if (ts.isCallExpression(node) && next(node.expression) === 'useTranslation')
      return { type: 'result', hook: node }
    if (ts.isPropertyAccessExpression(node)) return member(next(node.expression), node.name.text)
    if (ts.isElementAccessExpression(node) && ts.isLiteralExpression(node.argumentExpression))
      return member(next(node.expression), node.argumentExpression.text)
    if (!ts.isIdentifier(node)) return
    const symbol = checker.getSymbolAtLocation(node)
    if (!symbol || symbol.declarations?.length !== 1) return
    if (imports.has(symbol)) return imports.get(symbol)
    const decl = symbol.declarations[0]!
    const variable = ts.isBindingElement(decl) ? decl.parent.parent : decl
    if (
      !ts.isVariableDeclaration(variable) ||
      !ts.isVariableDeclarationList(variable.parent) ||
      !variable.initializer
    )
      return
    const base = next(variable.initializer)
    if (!(variable.parent.flags & ts.NodeFlags.Const)) {
      if (translator(base)) return 'ambiguous'
      if (
        ts.isBindingElement(decl) &&
        typeof base === 'object' &&
        base.type === 'result' &&
        (ts.isArrayBindingPattern(decl.parent)
          ? decl.parent.elements[0] === decl
          : (decl.propertyName ?? decl.name).getText() === 't')
      )
        return 'ambiguous'
      return
    }
    if (!ts.isBindingElement(decl)) return base
    if (decl.dotDotDotToken || decl.initializer) return
    if (ts.isArrayBindingPattern(decl.parent))
      return decl.parent.elements[0] === decl ? member(base, '0') : undefined
    const key = decl.propertyName ?? decl.name
    if (ts.isIdentifier(key) || ts.isStringLiteral(key)) return member(base, key.text)
  }
  return resolve
}
