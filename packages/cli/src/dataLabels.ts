import ts from 'typescript'
import type { Binding } from './location.js'

type Path = (string | number)[]
type Source = { value: ts.Expression; name: string; path: Path }

function access(expr: ts.Expression) {
  const path: Path = []
  while (ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr)) {
    if (expr.questionDotToken) return
    if (ts.isPropertyAccessExpression(expr)) path.unshift(expr.name.text)
    else if (ts.isNumericLiteral(expr.argumentExpression))
      path.unshift(Number(expr.argumentExpression.text))
    else return
    expr = expr.expression
  }
  if (ts.isIdentifier(expr)) return { id: expr, path }
}

function property(value: ts.Expression, key: string | number) {
  if (typeof key === 'number') {
    if (!ts.isArrayLiteralExpression(value) || value.elements.some(ts.isSpreadElement)) return
    return value.elements[key]
  }
  if (!ts.isObjectLiteralExpression(value)) return
  let match: ts.Expression | undefined
  for (const field of value.properties) {
    if (
      !ts.isPropertyAssignment(field) ||
      !(ts.isIdentifier(field.name) || ts.isStringLiteral(field.name))
    )
      return
    if (field.name.text === key) {
      if (match) return
      match = field.initializer
    }
  }
  return match
}

function descend(source: Source) {
  let { value, name } = source
  for (const key of source.path) {
    const next = property(value, key)
    if (!next) return
    name += typeof key === 'number' ? '[' + key + ']' : '.' + key
    value = next
  }
  return { value, name }
}

// A data definition must belong to this function and have no other consumers.
function local(id: ts.Identifier, checker: ts.TypeChecker, field?: string) {
  const symbol = checker.getSymbolAtLocation(id)
  const decl = symbol?.valueDeclaration
  if (
    !symbol ||
    !decl ||
    !ts.isVariableDeclaration(decl) ||
    !ts.isIdentifier(decl.name) ||
    !decl.initializer ||
    decl.end >= id.pos
  )
    return
  const list = decl.parent
  if (
    !ts.isVariableDeclarationList(list) ||
    !(list.flags & ts.NodeFlags.Const) ||
    !ts.isVariableStatement(list.parent)
  )
    return
  const block = list.parent.parent
  if (!ts.isBlock(block) || !ts.isFunctionLike(block.parent)) return
  for (let n: ts.Node = id; n !== block; n = n.parent) if (!n.parent || ts.isFunctionLike(n)) return
  if (hasOtherUse(block, id, checker, field)) return
  return decl.initializer
}

function hasOtherUse(root: ts.Node, id: ts.Identifier, checker: ts.TypeChecker, field?: string) {
  const symbol = checker.getSymbolAtLocation(id)
  function check(n: ts.Node): boolean {
    if (
      ts.isIdentifier(n) &&
      n !== id &&
      n.text === id.text &&
      n.parent !== symbol?.valueDeclaration
    ) {
      if (
        ts.isShorthandPropertyAssignment(n.parent) &&
        checker.getShorthandAssignmentValueSymbol(n.parent) === symbol
      )
        return true
      if (checker.getSymbolAtLocation(n) === symbol) {
        const prop = n.parent
        // Other fields such as href may be read alongside a mapped label.
        if (
          field &&
          ts.isPropertyAccessExpression(prop) &&
          prop.expression === n &&
          prop.name.text !== field &&
          ts.isJsxExpression(prop.parent)
        )
          return false
        return true
      }
    }
    return !!ts.forEachChild(n, check)
  }
  return check(root)
}

function sources(expr: ts.Expression, checker: ts.TypeChecker): Source[] {
  const ref = access(expr)
  if (!ref) return [{ value: expr, name: 'JSX', path: [] }]
  const { id, path } = ref
  const param = checker.getSymbolAtLocation(id)?.valueDeclaration
  if (!param || !ts.isParameter(param)) {
    const value = local(id, checker, typeof path[0] === 'string' ? path[0] : undefined)
    return value ? [{ value, name: id.text, path }] : []
  }
  const callback = param.parent
  if (
    !ts.isArrowFunction(callback) ||
    callback.parameters[0] !== param ||
    callback.parameters.length > 2 ||
    callback.parameters.some((p) => p.dotDotDotToken) ||
    !ts.isIdentifier(param.name) ||
    param.initializer
  )
    return []
  const call = callback.parent
  if (
    !ts.isCallExpression(call) ||
    call.arguments[0] !== callback ||
    !ts.isPropertyAccessExpression(call.expression) ||
    call.expression.name.text !== 'map'
  )
    return []
  const array = call.expression.expression
  if (
    !ts.isIdentifier(array) ||
    hasOtherUse(callback, id, checker, typeof path[0] === 'string' ? path[0] : undefined)
  )
    return []
  const value = local(array, checker)
  if (!value || !ts.isArrayLiteralExpression(value) || value.elements.some(ts.isSpreadElement))
    return []
  return value.elements.map((item, index) => ({
    value: item,
    name: array.text + '[' + index + ']',
    path,
  }))
}

export function dataLabels(expr: ts.Expression, checker: ts.TypeChecker) {
  const result: { literal: ts.StringLiteralLike; binding: Binding }[] = []
  function collect(value: ts.Expression, name: string, group?: number) {
    if (ts.isParenthesizedExpression(value)) return collect(value.expression, name, group)
    if (ts.isConditionalExpression(value)) {
      const branch = group ?? value.getStart()
      collect(value.whenTrue, name + ' · true', branch)
      collect(value.whenFalse, name + ' · false', branch)
    } else if (
      ts.isBinaryExpression(value) &&
      [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.QuestionQuestionToken].includes(
        value.operatorToken.kind,
      )
    ) {
      collect(value.right, name + ' · ' + value.operatorToken.getText(), group ?? value.getStart())
    } else if (
      ts.isStringLiteralLike(value) &&
      /\p{L}/u.test(value.text) &&
      !/[{}#&<>]/.test(value.text)
    ) {
      const line = value.getSourceFile().getLineAndCharacterOfPosition(value.getStart()).line + 1
      result.push({
        literal: value,
        binding: {
          kind: 'plain',
          message: value.text,
          args: [],
          parts: [value.text],
          origin: { name, line, uses: 1, ...(group !== undefined ? { branch: group } : {}) },
        },
      })
    }
  }
  if (
    !ts.isIdentifier(expr) &&
    !ts.isPropertyAccessExpression(expr) &&
    !ts.isElementAccessExpression(expr) &&
    !ts.isConditionalExpression(expr) &&
    !ts.isBinaryExpression(expr) &&
    !ts.isParenthesizedExpression(expr)
  )
    return result
  for (const source of sources(expr, checker)) {
    const target = descend(source)
    if (
      !target ||
      (ts.isIdentifier(expr) && source.name === expr.text && ts.isStringLiteralLike(target.value))
    )
      continue
    collect(target.value, target.name)
  }
  return result
}
