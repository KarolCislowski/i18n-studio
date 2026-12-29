import type { EditRuntime } from '../integrations/editRuntime'
import ts from 'typescript'
import { posix } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'

function manual(): never {
  throw new CatalogError(
    'Cannot isolate this src safely. Resolve the key in the parent component and pass the resolved URL as a prop.',
  )
}

export function rewrite(
  path: string,
  text: string,
  offset: number,
  source: string,
  folder: string,
  key: string,
  runtime: EditRuntime,
  bindings?: Map<string, string>,
) {
  if (path.startsWith('@workspace/') || !/\.[jt]sx$/.test(path)) manual()
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const names = new Set<string>()
  let attribute: ts.JsxAttribute | undefined
  function visit(node: ts.Node) {
    if (ts.isIdentifier(node)) names.add(node.text)
    if (ts.isJsxAttribute(node) && node.getStart(file) === offset) attribute = node
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (
    !attribute ||
    !attribute.initializer ||
    !['src', 'poster', 'image', 'icon', 'background', 'href'].includes(attribute.name.getText(file))
  )
    manual()
  const initial = attribute.initializer
  const value = ts.isJsxExpression(initial) ? initial.expression : initial
  if (!value || !ts.isStringLiteralLike(value) || value.text !== source) manual()
  const propName = attribute.name.getText(file)
  const props = attribute.parent.properties
  if (
    props.some((p) =>
      ts.isJsxSpreadAttribute(p)
        ? p.pos > attribute!.pos
        : p !== attribute &&
          (p.name.getText(file) === propName ||
            (propName === 'src' && /^srcset$/i.test(p.name.getText(file)))),
    )
  )
    manual()
  let owner: ts.Node = attribute
  while (!ts.isFunctionLike(owner)) {
    if (!owner.parent) manual()
    owner = owner.parent
  }
  if (
    !(
      ts.isFunctionDeclaration(owner) ||
      ts.isArrowFunction(owner) ||
      ts.isFunctionExpression(owner)
    ) ||
    !owner.body ||
    owner.asteriskToken
  )
    manual()
  const declaration = owner.parent
  const name = ts.isFunctionDeclaration(owner)
    ? owner.name
    : ts.isVariableDeclaration(declaration)
      ? declaration.name
      : undefined
  const statement = ts.isFunctionDeclaration(owner) ? owner : declaration.parent.parent
  if (
    !name ||
    !ts.isIdentifier(name) ||
    !/^\p{Lu}/u.test(name.text) ||
    statement.parent !== file ||
    attribute.pos < owner.body.pos
  )
    manual()
  function directives(nodes: ts.NodeArray<ts.Statement>) {
    let end = 0
    const flags = new Set<string>()
    for (const node of nodes) {
      if (!ts.isExpressionStatement(node) || !ts.isStringLiteral(node.expression)) break
      flags.add(node.expression.text)
      end = node.end
    }
    return { end, flags }
  }
  const top = directives(file.statements)
  const body = owner.body
  const block = ts.isBlock(body) ? directives(body.statements) : undefined
  const client = runtime === 'use-intl' || top.flags.has('use client')
  const server = owner.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword)
  if (
    top.flags.has('use server') ||
    block?.flags.has('use server') ||
    (server && client) ||
    text.startsWith('#!')
  )
    manual()
  const relative = posix.relative(posix.dirname(path), folder)
  const base = (relative.startsWith('../') ? '' : './') + relative
  function unique(name: string) {
    let alias = name
    for (let i = 2; names.has(alias); i++) alias = name + i
    names.add(alias)
    return alias
  }
  const imports: string[] = []
  function named(name: string, module: string) {
    const alias = unique(name)
    imports.push(
      'import { ' +
        name +
        (alias === name ? '' : ' as ' + alias) +
        ' } from ' +
        JSON.stringify(module),
    )
    return alias
  }
  const call = server
    ? 'await ' + named('getLocalizedMedia', base + '/server') + '()'
    : client
      ? named('useLocalizedMedia', base + '/client') + '()'
      : named('localizedMedia', base + '/resolveMedia') +
        '(' +
        named('useLocale', 'next-intl') +
        '())'
  const previous = bindings?.get(name.text)
  const local = previous ?? unique('media')
  bindings?.set(name.text, local)
  const binding = '\n  const ' + local + ' = ' + call + ';\n  '
  const edits = [
    { start: top.end, end: top.end, content: (top.end ? '\n' : '') + imports.join('\n') + '\n' },
    {
      start: initial.getStart(file),
      end: initial.end,
      content: '{' + local + '(' + JSON.stringify(key) + ') ?? ' + JSON.stringify(source) + '}',
    },
  ]
  if (previous) edits.shift()
  else if (block) {
    const start = block.end || body.getStart(file) + 1
    edits.push({ start, end: start, content: binding })
  } else {
    const start = body.getStart(file)
    edits.push(
      { start, end: start, content: '{' + binding + 'return ' },
      { start: body.end, end: body.end, content: '\n}' },
    )
  }
  let to = text
  for (const edit of edits.sort((a, b) => b.start - a.start))
    to = to.slice(0, edit.start) + edit.content + to.slice(edit.end)
  const diagnostics = ts.transpileModule(to, {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: { jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.Latest },
  }).diagnostics
  if (diagnostics?.length) manual()
  function move(position: number) {
    const offset = edits.reduce(
      (at, e) => (e.end <= position ? at + e.content.length - (e.end - e.start) : at),
      position,
    )
    return { offset, line: to.slice(0, offset).split('\n').length }
  }
  return { to, move }
}
