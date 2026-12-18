import ts from 'typescript'
import {
  localTranslators,
  replacement,
  sourceQuote,
  visitLabels,
} from '../../../packages/cli/src/jsx.ts'

function directive(statement: ts.Statement) {
  return ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)
    ? statement.expression.text
    : undefined
}

function exported(statement: ts.VariableStatement | ts.FunctionDeclaration, name: string) {
  if (!ts.isSourceFile(statement.parent) || !/^[A-Z]/.test(name)) return false
  if (statement.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) return true
  return statement.parent.statements.some((item) => {
    if (ts.isExportAssignment(item))
      return (
        !item.isExportEquals && ts.isIdentifier(item.expression) && item.expression.text === name
      )
    if (
      !ts.isExportDeclaration(item) ||
      item.moduleSpecifier ||
      item.isTypeOnly ||
      !item.exportClause ||
      !ts.isNamedExports(item.exportClause)
    )
      return false
    return item.exportClause.elements.some(
      (spec) => !spec.isTypeOnly && (spec.propertyName ?? spec.name).text === name,
    )
  })
}

function componentOf(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (!ts.isFunctionLike(parent)) continue
    if (
      ts.isFunctionDeclaration(parent) &&
      parent.name &&
      !parent.asteriskToken &&
      exported(parent, parent.name.text)
    )
      return parent
    if (!ts.isArrowFunction(parent)) return
    const variable = parent.parent
    if (
      !ts.isVariableDeclaration(variable) ||
      variable.initializer !== parent ||
      !ts.isIdentifier(variable.name)
    )
      return
    const list = variable.parent
    if (
      ts.isVariableDeclarationList(list) &&
      list.flags & ts.NodeFlags.Const &&
      ts.isVariableStatement(list.parent) &&
      exported(list.parent, variable.name.text)
    )
      return parent
    return
  }
}

// A file may contain hundreds of candidates. Index each file and component once.
const identifiers = new WeakMap<ts.Node, Set<string>>()
function namesIn(scope: ts.Node) {
  const known = identifiers.get(scope)
  if (known) return known
  const names = new Set<string>()
  function visit(node: ts.Node) {
    if (ts.isIdentifier(node)) names.add(node.text)
    if (
      ts.isStringLiteralLike(node) &&
      /^next-intl(?:\/|$)/.test(node.text) &&
      (ts.isImportDeclaration(node.parent) ||
        ts.isExportDeclaration(node.parent) ||
        (ts.isCallExpression(node.parent) &&
          (node.parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.parent.expression) &&
              node.parent.expression.text === 'require'))) ||
        ts.isExternalModuleReference(node.parent))
    )
      names.add('next-intl')
    ts.forEachChild(node, visit)
  }
  visit(scope)
  identifiers.set(scope, names)
  return names
}

export function hasIntlImport(file: ts.SourceFile) {
  return namesIn(file).has('next-intl')
}

function factoryImport(
  file: ts.SourceFile,
  component: ts.Node,
  factory: string,
  moduleName: string,
) {
  const local = namesIn(component)
  if (local.has('t')) return
  const matches: string[] = []
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const path = statement.moduleSpecifier.text
    if (path !== 'next-intl' && path !== 'next-intl/server') continue
    const clause = statement.importClause
    if (!clause || clause.isTypeOnly) continue
    const bindings = clause.namedBindings
    if (!bindings) continue
    if (ts.isNamespaceImport(bindings)) {
      if (local.has(bindings.name.text)) return
      continue
    }
    for (const spec of bindings.elements) {
      if (spec.isTypeOnly) continue
      const imported = (spec.propertyName ?? spec.name).text
      if (!['useTranslations', 'getTranslations', 'createTranslator'].includes(imported)) continue
      // An existing call or a shadowed alias needs manual review.
      if (local.has(spec.name.text)) return
      if (imported === factory && path === moduleName) matches.push(spec.name.text)
    }
  }
  if (matches.length > 1) return
  if (matches.length === 1) return { name: matches[0]!, reuse: true }
  if (namesIn(file).has(factory)) return
  return { name: factory, reuse: false }
}

export function translatorInsertion(
  child: ts.JsxChild,
  source: string,
  checker: () => ts.TypeChecker,
) {
  const component = componentOf(child)
  const body = component?.body
  if (!component || !body || child.pos < body.pos) return
  const block = ts.isBlock(body)
  const first = block ? body.statements[0] : undefined
  if (block && (!first || directive(first) !== undefined)) return
  const file = child.getSourceFile()
  const asyncComponent = component.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.AsyncKeyword)
  const factory = asyncComponent ? 'getTranslations' : 'useTranslations'
  const moduleName = asyncComponent ? 'next-intl/server' : 'next-intl'
  let importAt = 0
  for (const statement of file.statements) {
    const value = directive(statement)
    if (value === undefined) {
      importAt = statement.getStart()
      break
    }
    if (value === 'use server' || (asyncComponent && value === 'use client')) return
  }
  if (hasIntlImport(file) && localTranslators(child, checker()).length) return
  const selected = factoryImport(file, component, factory, moduleName)
  if (!selected) return
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const quote = sourceQuote(file)
  const style = file.statements.find((s) => ts.isImportDeclaration(s) || directive(s) !== undefined)
  const importLine = selected.reuse
    ? ''
    : 'import { ' +
      factory +
      ' } from ' +
      quote +
      moduleName +
      quote +
      (style?.getText().endsWith(';') ? ';' : '')
  const translator =
    'const t = ' +
    (asyncComponent ? 'await ' : '') +
    selected.name +
    '()' +
    (first?.getText().endsWith(';') ? ';' : '')
  const indent =
    source
      .slice(0, (first ?? body).getStart())
      .split('\n')
      .at(-1)
      ?.match(/^\s*/)?.[0] || '  '
  const start = body.getStart() + (block ? 1 : 0)
  const imports = importLine ? importLine + newline : ''
  const binding = !block
    ? '{' + newline + '  ' + translator + newline + '  return '
    : newline +
      indent +
      translator +
      (source[start] === '\n' || source[start] === '\r' ? '' : newline + indent)
  const closing = block ? undefined : { start: body.end, end: body.end, text: newline + '}' }
  return { closing, quote, importAt, imports, start, binding, importLine, translator, newline }
}

function insertion(
  child: ts.JsxChild,
  checker: () => ts.TypeChecker,
  source: string,
  key: string,
  bindings?: Record<string, string>,
) {
  const insert = translatorInsertion(child, source, checker)
  if (!insert) return
  const { importAt, imports, start, binding, importLine, translator, newline } = insert
  const file = child.getSourceFile()
  const bodyEnd = insert.closing?.start ?? source.length
  const prepared =
    source.slice(0, importAt) +
    imports +
    source.slice(importAt, start) +
    binding +
    source.slice(start, bodyEnd) +
    (insert.closing?.text ?? '') +
    source.slice(bodyEnd)
  const change = replacement(
    prepared,
    child.getStart() + imports.length + binding.length,
    key,
    bindings,
  )
  if (!change) return
  return {
    ...change,
    after: [importLine, translator, change.after].filter(Boolean).join(newline),
    line: file.getLineAndCharacterOfPosition(child.getStart()).line + 1,
  }
}

export function firstTranslator(
  source: string,
  offset: number,
  key: string,
  bindings?: Record<string, string>,
) {
  let result: ReturnType<typeof insertion>
  visitLabels(
    source,
    (_, child, checker) => {
      if (child.getStart() === offset) result = insertion(child, checker, source, key, bindings)
    },
    undefined,
    bindings ? 'bound' : 'preview',
  )
  return result
}
