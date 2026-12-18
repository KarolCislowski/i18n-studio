import ts from 'typescript'
import { bindSegments, templateSegments, selectedArguments } from './bindings.js'
import type { Binding } from './location.js'

function declaration(child: ts.JsxChild, checker: ts.TypeChecker) {
  if (!ts.isJsxExpression(child) || !child.expression || !ts.isIdentifier(child.expression)) return
  const symbol = checker.getSymbolAtLocation(child.expression)
  const variable = symbol?.valueDeclaration
  if (
    !symbol ||
    !variable ||
    !ts.isVariableDeclaration(variable) ||
    !ts.isIdentifier(variable.name) ||
    !variable.initializer ||
    variable.end >= child.getStart()
  )
    return
  const list = variable.parent
  if (
    !ts.isVariableDeclarationList(list) ||
    !(list.flags & ts.NodeFlags.Const) ||
    list.declarations.length !== 1 ||
    !ts.isVariableStatement(list.parent)
  )
    return
  const statement = list.parent
  const block = statement.parent
  if (!ts.isBlock(block) || !ts.isFunctionLike(block.parent)) return
  for (let node: ts.Node = child; node !== block; node = node.parent) {
    if (!node.parent || ts.isFunctionLike(node)) return
  }
  return { symbol, statement, init: variable.initializer, name: variable.name.text, block }
}

function segments(node: ts.Expression): (string | ts.Expression)[] {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = segments(node.left)
    if (typeof left[0] === 'string' || ts.isStringLiteralLike(node.right))
      return [...left, ...templateSegments(node.right)]
  }
  return templateSegments(node)
}

function simple(node: ts.Expression): boolean {
  return (
    ts.isIdentifier(node) ||
    ts.isNumericLiteral(node) ||
    (ts.isPropertyAccessExpression(node) && !node.questionDotToken && simple(node.expression))
  )
}

function formatted(
  parts: (string | ts.Expression)[],
  checker: ts.TypeChecker,
  name: string,
  line: number,
): Binding | undefined {
  const call = parts[1],
    suffix = parts[2]
  if (
    parts.length !== 3 ||
    parts[0] !== '' ||
    typeof suffix !== 'string' ||
    !/^ \p{L}[^{}#&<>]*$/u.test(suffix) ||
    !call ||
    typeof call === 'string' ||
    !ts.isCallExpression(call) ||
    !ts.isIdentifier(call.expression) ||
    !/^format[A-Z]/.test(call.expression.text) ||
    call.arguments.length !== 1 ||
    call.questionDotToken ||
    call.typeArguments
  )
    return
  const raw = call.arguments[0]!
  if (
    !simple(raw) &&
    !(
      ts.isCallExpression(raw) &&
      ts.isIdentifier(raw.expression) &&
      /^get[A-Z]/.test(raw.expression.text) &&
      !raw.questionDotToken &&
      raw.arguments.every(simple)
    )
  )
    return
  const flags = checker.getTypeAtLocation(raw).flags
  if (!(flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.Any | ts.TypeFlags.Unknown))) return
  const expression = raw.getText()
  return {
    kind: 'plural',
    message: '{count, plural, other {#' + suffix + '}}',
    args: [{ name: 'count', expression, choices: [expression] }],
    parts: ['', suffix],
    origin: {
      name,
      line,
      uses: 0,
      formatter: call.expression.text,
      unverified: !(flags & ts.TypeFlags.NumberLike),
    },
  }
}

export function traceLabel(child: ts.JsxChild, checker: ts.TypeChecker): Binding | undefined {
  const local = declaration(child, checker)
  if (!local) return
  const { name, statement, init, symbol, block } = local
  const line = child.getSourceFile().getLineAndCharacterOfPosition(statement.getStart()).line + 1
  const parts = segments(init)
  let binding: Binding | undefined
  if (ts.isStringLiteralLike(init) && /\p{L}/u.test(init.text) && !/[{}#&<>]/.test(init.text))
    binding = { kind: 'plain', message: init.text, args: [], parts: [init.text] }
  else binding = formatted(parts, checker, name, line) ?? bindSegments(child, () => checker, parts)
  if (!binding) return
  let uses = 0
  function count(node: ts.Node) {
    if (
      ts.isIdentifier(node) &&
      node.text === name &&
      node.parent !== symbol.valueDeclaration &&
      (checker.getSymbolAtLocation(node) === symbol ||
        (ts.isShorthandPropertyAssignment(node.parent) &&
          checker.getShorthandAssignmentValueSymbol(node.parent) === symbol))
    )
      uses++
    ts.forEachChild(node, count)
  }
  count(block)
  return {
    ...binding,
    args: binding.args.map((arg) => ({ ...arg, choices: [arg.expression] })),
    origin: { ...binding.origin, name, line, uses },
  }
}

function freshName(source: string, base: string) {
  let name = base
  for (let n = 2; new RegExp('\\b' + name + '\\b').test(source); n++) name = base + n
  return name
}

export function replaceLabel(
  source: string,
  child: ts.JsxChild,
  checker: ts.TypeChecker,
  binding: Binding,
  selection: Record<string, string>,
  translate: (site: ts.Node, args?: string) => string | undefined,
) {
  const local = declaration(child, checker)
  const origin = binding.origin
  if (!origin || !local) return
  const { statement, init } = local
  const { $target, $format, $numeric, ...selected } = selection
  const single = $target === 'usage'
  if (single ? origin.uses < 2 : $target !== 'definition') return
  if (origin.unverified && $numeric !== 'yes') return
  if (origin.formatter ? $format !== 'keep' && $format !== 'locale' : $format !== undefined) return
  if (
    binding.args.some((arg) => selected[arg.name] !== arg.expression) ||
    Object.keys(selected).length !== binding.args.length
  )
    return
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const indent = source.slice(0, statement.getStart()).split('\n').at(-1)?.match(/^\s*/)?.[0] ?? ''
  const end = (statement.getText().endsWith(';') ? ';' : '') + newline + indent
  let prefix = ''
  let original = init.getText()
  let args = selectedArguments(binding, selected)
  if (binding.kind === 'plain') args = undefined
  if (origin.formatter) {
    const stem =
      origin.name.match(/^([a-z][a-zA-Z0-9]*Count)(?:Label|Text|Title)$/)?.[1] ?? 'rawCount'
    const count = freshName(source, stem)
    const display = freshName(source, 'formattedCount')
    prefix = 'const ' + count + ' = ' + selected.count + end
    let formatted = origin.formatter + '(' + count + ')'
    if (single) {
      prefix += 'const ' + display + ' = ' + formatted + end
      formatted = display
      const call = segments(init)[1] as ts.Expression
      original =
        source.slice(init.getStart(), call.getStart()) + display + source.slice(call.end, init.end)
    }
    args = '{ count: ' + count + ($format === 'keep' ? ', formattedCount: ' + formatted : '') + ' }'
  } else if (single && binding.args.length) {
    const names: Record<string, string> = {}
    for (const arg of binding.args) {
      const value = freshName(source, 'labelValue' + Object.keys(names).length)
      prefix += 'const ' + value + ' = ' + arg.expression + end
      names[arg.name] = value
    }
    const pieces = segments(init)
    let index = 0
    for (const part of pieces
      .filter((piece): piece is ts.Expression => typeof piece !== 'string')
      .reverse()) {
      const arg = binding.args[binding.args.length - 1 - index++]!
      original =
        original.slice(0, part.getStart() - init.getStart()) +
        names[arg.name] +
        original.slice(part.end - init.getStart())
    }
    args = '{ ' + binding.args.map((arg) => arg.name + ': ' + names[arg.name]).join(', ') + ' }'
  }
  const call = translate(single ? child : init, args)
  if (!call) return
  const start = statement.getStart()
  const before = statement.getText()
  const after =
    prefix +
    source.slice(start, init.getStart()) +
    (single ? original : call.slice(1, -1)) +
    source.slice(init.end, statement.end)
  const updated =
    source.slice(0, start) +
    after +
    source.slice(statement.end, single ? child.getStart() : source.length) +
    (single ? call + source.slice(child.end) : '')
  return {
    binding,
    updated,
    before: before + (single ? newline + child.getText() : ''),
    after: after + (single ? newline + call : ''),
    line: child.getSourceFile().getLineAndCharacterOfPosition(child.getStart()).line + 1,
  }
}
