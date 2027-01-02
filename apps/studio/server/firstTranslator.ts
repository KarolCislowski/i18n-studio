import { nativeCall, type NativeCreator } from './nativeCreator'
import type { EditRuntime } from './integrations/editRuntime'
import ts from 'typescript'
import { translatorDiagnostic } from './translatorDiagnostic'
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

function isReactMemo(call: ts.CallExpression, checker: ts.TypeChecker) {
  const callee = call.expression
  const property = ts.isPropertyAccessExpression(callee)
  if (property && callee.name.text !== 'memo') return false
  const target = property ? callee.expression : callee
  if (!ts.isIdentifier(target)) return false
  const ref = checker.getSymbolAtLocation(target)?.declarations?.[0]
  if (!ref) return false
  let clause: ts.ImportClause | undefined
  if (property) {
    if (ts.isNamespaceImport(ref)) clause = ref.parent
    if (ts.isImportClause(ref)) clause = ref
  } else if (
    ts.isImportSpecifier(ref) &&
    !ref.isTypeOnly &&
    (ref.propertyName ?? ref.name).text === 'memo'
  ) {
    clause = ref.parent.parent
  }
  return (
    !!clause &&
    !clause.isTypeOnly &&
    ts.isImportDeclaration(clause.parent) &&
    ts.isStringLiteral(clause.parent.moduleSpecifier) &&
    clause.parent.moduleSpecifier.text === 'react'
  )
}

function componentOf(node: ts.Node, checker: () => ts.TypeChecker) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (!ts.isFunctionLike(parent)) continue
    if (
      ts.isFunctionDeclaration(parent) &&
      parent.name &&
      !parent.asteriskToken &&
      exported(parent, parent.name.text)
    )
      return parent
    if (!ts.isArrowFunction(parent) && !ts.isFunctionExpression(parent)) return
    let initializer: ts.Expression = parent
    if (ts.isCallExpression(parent.parent)) {
      const call = parent.parent
      if (
        call.arguments[0] !== parent ||
        parent.asteriskToken ||
        parent.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.AsyncKeyword) ||
        !isReactMemo(call, checker())
      )
        return
      initializer = call
    } else if (!ts.isArrowFunction(parent)) return
    const variable = initializer.parent
    if (
      !ts.isVariableDeclaration(variable) ||
      variable.initializer !== initializer ||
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
      /^(?:next-intl|use-intl)(?:\/|$)/.test(node.text) &&
      (ts.isImportDeclaration(node.parent) ||
        ts.isExportDeclaration(node.parent) ||
        (ts.isCallExpression(node.parent) &&
          (node.parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
            (ts.isIdentifier(node.parent.expression) &&
              node.parent.expression.text === 'require'))) ||
        ts.isExternalModuleReference(node.parent))
    )
      names.add(node.text.split('/')[0]!)
    ts.forEachChild(node, visit)
  }
  visit(scope)
  identifiers.set(scope, names)
  return names
}

export function hasIntlImport(file: ts.SourceFile) {
  return namesIn(file).has('next-intl') || namesIn(file).has('use-intl')
}

function factoryImport(
  file: ts.SourceFile,
  component: ts.Node,
  factory: string,
  moduleName: string,
) {
  const local = namesIn(component)
  const matches: string[] = []
  for (const statement of file.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue
    const path = statement.moduleSpecifier.text
    if (
      path !== 'use-intl' &&
      path !== 'next-intl' &&
      path !== 'next-intl/server' &&
      path !== 'react-i18next'
    )
      continue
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
      if (
        !['useTranslation', 'useTranslations', 'getTranslations', 'createTranslator'].includes(
          imported,
        )
      )
        continue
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

// Only bypass t when every occurrence is a property or a nested parameter.
function bindingName(
  component: ts.FunctionLikeDeclaration,
  checker: () => ts.TypeChecker,
  factory: string,
) {
  const names = namesIn(component)
  if (!names.has('t') && factory !== 't') return 't'
  function unsafe(node: ts.Node): boolean {
    if (ts.isIdentifier(node) && node.text === 't') {
      if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) return false
      const decl = checker().getSymbolAtLocation(node)?.valueDeclaration
      return (
        !decl ||
        !ts.isParameter(decl) ||
        decl.parent === component ||
        decl.pos < component.pos ||
        decl.end > component.end
      )
    }
    return !!ts.forEachChild(node, unsafe)
  }
  if (unsafe(component)) return
  let name = 'translate'
  for (let i = 2; names.has(name) || factory === name; i++) name = 'translate' + i
  return name
}

export function translatorInsertion(
  child: ts.Node,
  source: string,
  checker: () => ts.TypeChecker,
  runtime: EditRuntime | NativeCreator,
) {
  const component = componentOf(child, checker)
  const body = component?.body
  if (!component || !body || child.pos < body.pos) return
  const block = ts.isBlock(body)
  const first = block ? body.statements[0] : undefined
  if (block && (!first || directive(first) !== undefined)) return
  const file = child.getSourceFile()
  const asyncComponent = component.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.AsyncKeyword)
  const native = typeof runtime === 'object' ? runtime : undefined
  if (native && (asyncComponent || hasIntlImport(file))) return
  if (
    (runtime === 'use-intl' && asyncComponent) ||
    namesIn(file).has(runtime === 'use-intl' ? 'next-intl' : 'use-intl')
  )
    return
  const factory = native ? 'useTranslation' : asyncComponent ? 'getTranslations' : 'useTranslations'
  const moduleName =
    typeof runtime === 'object' ? 'react-i18next' : asyncComponent ? 'next-intl/server' : runtime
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
  const name = bindingName(component, checker, selected.name)
  if (!name) return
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
    'const ' +
    (native ? (name === 't' ? '{ t }' : '{ t: ' + name + ' }') : name) +
    ' = ' +
    (asyncComponent ? 'await ' : '') +
    selected.name +
    (native ? '(' + quote + native.namespace + quote + ')' : '()') +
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
  return {
    name,
    closing,
    quote,
    importAt,
    imports,
    start,
    binding,
    importLine,
    translator,
    newline,
  }
}

function insertion(
  child: ts.Node,
  checker: () => ts.TypeChecker,
  source: string,
  key: string,
  runtime: EditRuntime | NativeCreator,
  bindings?: Record<string, string>,
) {
  const insert = translatorInsertion(child, source, checker, runtime)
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
    typeof runtime === 'object' ? nativeCall(runtime) : undefined,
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
  onFailure?: (message: string) => void,
  runtime: EditRuntime | NativeCreator = 'next-intl',
) {
  let result: ReturnType<typeof insertion>
  visitLabels(
    source,
    (_, jsx, checker, _binding, _last, literal) => {
      const child = literal ?? jsx
      if (child.getStart() !== offset) return
      result = insertion(child, checker, source, key, runtime, bindings)
      if (!result) onFailure?.(translatorDiagnostic(child, checker(), key))
    },
    undefined,
    bindings ? 'bound' : 'preview',
  )
  return result
}
