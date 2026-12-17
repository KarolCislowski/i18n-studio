import ts from 'typescript'
import { translatedAttributes } from '../../../../packages/cli/src/attributes'

import { localProgram, namespaceOf, translatorFactory } from '../../../../packages/cli/src/jsx'
import { copyContext } from '../setup/copyContext'

const markers = new Set([
  'data-i18n-key',
  ...[...translatedAttributes.keys()].map((name) => 'data-i18n-' + name),
])
export type UsageLocation = {
  path: string
  component: string | undefined
  line: number
  column: number
}
export type DirectUse = UsageLocation & {
  role: string | undefined
  key: string
  raw: boolean
  call: string
}
export type Reference = DirectUse | (UsageLocation & { prefix: string })

export type CallSite = {
  reference: DirectUse
  factory: ts.CallExpression
  arg: ts.StringLiteralLike
  base: string
  key: string
}
export function references(path: string, source: string, collect?: (site: CallSite) => void) {
  const found: Reference[] = []
  if (!source.includes('next-intl') && !source.includes('data-i18n-')) return found
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const program = localProgram(file)
  if (program.getSyntacticDiagnostics(file).length) throw Error('Cannot parse source file.')
  const checker = program.getTypeChecker()
  function record(node: ts.Expression, namespace: string | undefined, factory: ts.CallExpression) {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart())
    const context = copyContext(node)
    const location = {
      path,
      line: line + 1,
      column: character + 1,
      component: context.component,
    }
    const parent = node.parent
    const target =
      ts.isPropertyAccessExpression(parent) &&
      parent.expression === node &&
      ['rich', 'markup', 'raw', 'has'].includes(parent.name.text)
        ? parent
        : node
    const call = target.parent
    const arg =
      ts.isCallExpression(call) && call.expression === target ? call.arguments[0] : undefined
    const base = namespace ? namespace + '.' : ''
    if (namespace !== undefined && arg && ts.isStringLiteralLike(arg)) {
      const reference = {
        role: context.tag ? context.role : undefined,
        call:
          (ts.isIdentifier(node) ? node.text : 'translator') +
          (ts.isPropertyAccessExpression(target) ? '.' + target.name.text : ''),
        ...location,
        key: base + arg.text,
        raw: ts.isPropertyAccessExpression(target) && target.name.text === 'raw',
      }
      found.push(reference)
      collect?.({ factory, arg, base, key: reference.key, reference })
    } else {
      const head =
        namespace !== undefined && arg && ts.isTemplateExpression(arg) ? arg.head.text : ''
      found.push({ ...location, prefix: base + head })
    }
  }
  function unresolved(node: ts.Node, prefix = '') {
    const { line, character } = file.getLineAndCharacterOfPosition(node.getStart())
    found.push({
      path,
      component: copyContext(node).component,
      line: line + 1,
      column: character + 1,
      prefix,
    })
  }
  function intlModule(node: ts.Node | undefined) {
    return (
      !!node &&
      ts.isStringLiteralLike(node) &&
      ['next-intl', 'next-intl/server'].includes(node.text)
    )
  }
  function visit(node: ts.Node) {
    if (ts.isImportDeclaration(node) && intlModule(node.moduleSpecifier)) {
      const names = node.importClause?.namedBindings
      if (names && ts.isNamespaceImport(names) && !node.importClause?.isTypeOnly) unresolved(node)
    }
    if (ts.isExportDeclaration(node) && intlModule(node.moduleSpecifier) && !node.isTypeOnly)
      unresolved(node)
    if (
      ts.isCallExpression(node) &&
      intlModule(node.arguments[0]) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText() === 'require')
    )
      unresolved(node)
    if (ts.isJsxAttribute(node) && markers.has(node.name.getText())) {
      const text = node.initializer
      unresolved(node, text && ts.isStringLiteral(text) ? text.text : '')
    }
    if (ts.isCallExpression(node) && translatorFactory(node, checker)) {
      const value = ts.isAwaitExpression(node.parent) ? node.parent : node
      const declaration = value.parent
      if (
        !ts.isVariableDeclaration(declaration) ||
        !ts.isIdentifier(declaration.name) ||
        ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Export
      ) {
        record(value, namespaceOf(node, checker), node)
      }
    }
    if (ts.isIdentifier(node)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent)
        ? checker.getShorthandAssignmentValueSymbol(node.parent)
        : checker.getSymbolAtLocation(node)
      const imported = symbol?.declarations?.[0]
      if (
        imported &&
        ts.isImportSpecifier(imported) &&
        !ts.isImportSpecifier(node.parent) &&
        !(ts.isCallExpression(node.parent) && node.parent.expression === node) &&
        ['useTranslations', 'getTranslations', 'createTranslator'].includes(
          (imported.propertyName ?? imported.name).text,
        ) &&
        intlModule(imported.parent.parent.parent.moduleSpecifier)
      )
        unresolved(node)
      const binding = symbol?.valueDeclaration
      if (binding && ts.isVariableDeclaration(binding) && binding.name !== node) {
        const init = binding.initializer
        const factory = init && ts.isAwaitExpression(init) ? init.expression : init
        if (factory && ts.isCallExpression(factory) && translatorFactory(factory, checker)) {
          const stable =
            ts.isVariableDeclarationList(binding.parent) &&
            Boolean(binding.parent.flags & ts.NodeFlags.Const)
          record(node, stable ? namespaceOf(factory, checker) : undefined, factory)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}
