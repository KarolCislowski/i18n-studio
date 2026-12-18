import ts from 'typescript'
import type { Binding } from './location.js'
import { literalCopy } from './staticText.js'

type Value = { expression: string; name: string; type: 'number' | 'text' | 'date' }
type Checker = () => ts.TypeChecker
const safeName = /^[a-zA-Z][a-zA-Z0-9_]*$/
function numberType(type: ts.Type) {
  return !!(type.flags & ts.TypeFlags.NumberLike)
}
function reference(node: ts.Expression, checker: Checker): Value | undefined {
  if (ts.isNumericLiteral(node) && Number.isSafeInteger(Number(node.text)))
    return { expression: node.text, name: 'count', type: 'number' }
  const formatted = ts.isCallExpression(node)
  if (formatted) {
    if (
      !ts.isCallExpression(node) ||
      node.arguments.length ||
      node.questionDotToken ||
      !ts.isPropertyAccessExpression(node.expression) ||
      node.expression.questionDotToken ||
      node.expression.name.text !== 'toLocaleString'
    )
      return
    node = node.expression.expression
  }
  const expression = node.getText()
  const name = expression.split('.').at(-1)!
  if (
    !safeName.test(name) ||
    ['constructor', 'prototype'].includes(name) ||
    !/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(expression)
  )
    return
  let base = node
  while (ts.isPropertyAccessExpression(base)) base = base.expression
  if (!ts.isIdentifier(base) || !checker().getSymbolAtLocation(base)) return
  const type = checker().getTypeAtLocation(node)
  if (numberType(type)) return { expression, name, type: 'number' }
  if (formatted) return
  if (checker().typeToString(type) === 'Date') return { expression, name, type: 'date' }
  if (!(type.flags & (ts.TypeFlags.StringLike | ts.TypeFlags.Any | ts.TypeFlags.Unknown))) return
  return { expression, name, type: 'text' }
}

function numericChoices(child: ts.JsxChild, checker: Checker) {
  const c = checker()
  return c
    .getSymbolsInScope(child, ts.SymbolFlags.Value)
    .filter((symbol) => {
      const declaration = symbol.valueDeclaration
      return (
        declaration &&
        declaration.end < child.pos &&
        safeName.test(symbol.name) &&
        (ts.isParameter(declaration) ||
          ts.isBindingElement(declaration) ||
          ts.isVariableDeclaration(declaration)) &&
        numberType(c.getTypeOfSymbolAtLocation(symbol, child))
      )
    })
    .map((symbol) => symbol.name)
}
function safeText(value: string) {
  return !/[<>{}#&]/.test(value)
}
function normalize(text: string) {
  return text.replace(/\s+/gu, ' ')
}
function plural(
  expression: string,
  parts: string[],
  other: string,
  child: ts.JsxChild,
  checker: Checker,
  one?: string,
): Binding {
  const choices = [...new Set([expression, ...numericChoices(child, checker)])]
  return {
    kind: 'plural',
    message: '{count, plural, ' + (one ? '=1 {' + one + '} ' : '') + 'other {' + other + '}}',
    args: [{ name: 'count', expression, choices }],
    parts,
  }
}

function conditional(node: ts.ConditionalExpression, child: ts.JsxChild, checker: Checker) {
  const { condition, whenTrue, whenFalse } = node
  if (
    !ts.isBinaryExpression(condition) ||
    condition.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken ||
    !ts.isNumericLiteral(condition.right) ||
    condition.right.text !== '1' ||
    !ts.isStringLiteralLike(whenTrue) ||
    !ts.isStringLiteralLike(whenFalse) ||
    !safeText(whenTrue.text + whenFalse.text) ||
    !whenTrue.text.trim() ||
    !whenFalse.text.trim()
  )
    return
  const count = reference(condition.left, checker)
  if (count?.type === 'number')
    return plural(count.expression, [], whenFalse.text, child, checker, whenTrue.text)
}

export function bindingFor(children: ts.JsxChild[], checker: Checker): Binding | undefined {
  const first = children[0]
  if (!first) return
  if (children.length === 1) {
    const literal = literalCopy(first).trim()
    if (literal) {
      const match = /^([1-9]\d{0,2}(?:[ \u00a0\u202f]\d{3})+|0|[1-9]\d*)\s+(\p{L}[^\d]*)$/u.exec(
        literal,
      )
      if (!match || !safeText(literal)) return
      const digits = match[1]!.replace(/\s/g, '')
      const suffix = normalize(match[2]!)
      if (!Number.isSafeInteger(Number(digits)) || /^[A-Z]{3}$/.test(suffix)) return
      return plural(digits, ['', ' ' + suffix], '# ' + suffix, first, checker)
    }
    if (
      ts.isJsxExpression(first) &&
      first.expression &&
      ts.isConditionalExpression(first.expression)
    )
      return conditional(first.expression, first, checker)
  }
  const segments: (string | ts.Expression)[] = []
  for (const child of children) {
    if (ts.isJsxText(child)) segments.push(child.text)
    else if (ts.isJsxExpression(child) && child.expression)
      segments.push(...templateSegments(child.expression))
    else return
  }
  return bindSegments(first, checker, segments)
}

export function templateSegments(node: ts.Expression): (string | ts.Expression)[] {
  if (ts.isStringLiteralLike(node)) return [node.text]
  if (ts.isTemplateExpression(node))
    return [
      node.head.text,
      ...node.templateSpans.flatMap((span) => [span.expression, span.literal.text]),
    ]
  return [node]
}

export function bindSegments(
  first: ts.JsxChild,
  checker: Checker,
  segments: (string | ts.Expression)[],
): Binding | undefined {
  const parts = ['']
  const values: Value[] = []
  for (const piece of segments) {
    if (typeof piece === 'string') parts[parts.length - 1] += piece
    else {
      const value = reference(piece, checker)
      if (!value || values.some((v) => v.name === value.name)) return
      values.push(value)
      parts.push('')
    }
  }
  if (!values.length || !safeText(parts.join('')) || !/[\p{L}%]/u.test(parts.join(''))) return
  parts[0] = parts[0]!.trimStart()
  parts[parts.length - 1] = parts.at(-1)!.trimEnd()
  const chunks = parts.map(normalize)
  const [value] = values
  const suffix = chunks[1]!
  const currency = /^ ([A-Z]{3})$/.exec(suffix)?.[1]
  if (
    values.length === 1 &&
    value?.type === 'number' &&
    !chunks[0] &&
    !currency &&
    /^ \p{L}/u.test(suffix)
  )
    return plural(value.expression, chunks, '#' + suffix, first, checker)
  let message = chunks[0]!
  for (const [i, item] of values.entries()) {
    const money =
      values.length === 1 &&
      item.type === 'number' &&
      currency &&
      Intl.supportedValuesOf('currency').includes(currency)
    const format = money
      ? ', number, ::currency/' + currency
      : item.type === 'text'
        ? ''
        : ', ' + item.type
    message += '{' + item.name + format + '}' + (money ? '' : chunks[i + 1])
  }
  return {
    kind: 'variables',
    message,
    parts: chunks,
    args: values.map(({ name, expression }) => ({ name, expression, choices: [expression] })),
  }
}

export function selectedArguments(binding: Binding, selection: Record<string, string>) {
  if (
    !selection ||
    typeof selection !== 'object' ||
    Array.isArray(selection) ||
    Object.keys(selection).length !== binding.args.length
  )
    return
  const pairs: string[] = []
  for (const arg of binding.args) {
    const chosen = arg.choices.find((choice) => choice === selection[arg.name])
    if (!chosen) return
    pairs.push(arg.name + ': ' + chosen)
  }
  return '{ ' + pairs.join(', ') + ' }'
}
