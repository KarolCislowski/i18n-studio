import ts from 'typescript'

function binding(node: ts.Node, checker: ts.TypeChecker) {
  return checker.getSymbolAtLocation(node)?.declarations?.[0]
}

function routerImport(node: ts.Node) {
  return (
    ts.isImportDeclaration(node) &&
    ts.isStringLiteral(node.moduleSpecifier) &&
    ['react-router', 'react-router-dom'].includes(node.moduleSpecifier.text) &&
    !node.importClause?.isTypeOnly
  )
}

export function routerName(node: ts.Node, checker: ts.TypeChecker) {
  if (ts.isIdentifier(node)) {
    const spec = binding(node, checker)
    if (
      spec &&
      ts.isImportSpecifier(spec) &&
      !spec.isTypeOnly &&
      routerImport(spec.parent.parent.parent)
    )
      return (spec.propertyName ?? spec.name).text
  }
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression)) {
    const ns = binding(node.expression, checker)
    if (ns && ts.isNamespaceImport(ns) && routerImport(ns.parent.parent)) return node.name.text
  }
}

export function unwrap(input: ts.Expression | undefined, checker: ts.TypeChecker) {
  let node = input
  for (let depth = 0; node && depth < 16; depth++) {
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node)
    ) {
      node = node.expression
    } else if (ts.isIdentifier(node)) {
      const value = binding(node, checker)
      if (
        !value ||
        !ts.isVariableDeclaration(value) ||
        !ts.isIdentifier(value.name) ||
        !ts.isVariableDeclarationList(value.parent) ||
        !(value.parent.flags & ts.NodeFlags.Const)
      )
        return
      node = value.initializer
    } else return node
  }
}

type Fields = Map<string, ts.Expression | true>
export function objectFields(node: ts.ObjectLiteralExpression, checker: ts.TypeChecker) {
  const fields: Fields = new Map()
  for (const prop of node.properties) {
    if (ts.isSpreadAssignment(prop) || ts.isComputedPropertyName(prop.name)) return
    const name = ts.isStringLiteralLike(prop.name) ? prop.name.text : prop.name.getText()
    if (!['path', 'index', 'children', 'basename'].includes(name)) continue
    if (fields.has(name)) return
    if (ts.isPropertyAssignment(prop)) fields.set(name, prop.initializer)
    else if (ts.isShorthandPropertyAssignment(prop)) {
      const value = checker.getShorthandAssignmentValueSymbol(prop)?.valueDeclaration
      if (
        !value ||
        !ts.isVariableDeclaration(value) ||
        !ts.isVariableDeclarationList(value.parent) ||
        !(value.parent.flags & ts.NodeFlags.Const) ||
        !value.initializer
      )
        return
      fields.set(name, value.initializer)
    } else return
  }
  return fields
}

export function jsxFields(attributes: ts.JsxAttributes) {
  const fields: Fields = new Map()
  for (const prop of attributes.properties) {
    if (ts.isJsxSpreadAttribute(prop)) return
    const name = prop.name.getText()
    if (!['path', 'index', 'basename', 'children'].includes(name)) continue
    if (fields.has(name) || name === 'children') return
    const value = prop.initializer
    if (value && ts.isJsxExpression(value)) {
      if (!value.expression) return
      fields.set(name, value.expression)
    } else fields.set(name, value ?? true)
  }
  return fields
}
