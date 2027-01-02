import ts from 'typescript'
import { i18nextBindings } from '../../../../packages/cli/src/i18nextBindings'
import { nativeResolver, type NativeSettings } from '../../../../packages/cli/src/i18nextReferences'
import { localProgram } from '../../../../packages/cli/src/jsx'
import type { DirectUse, Reference } from '../integrations/contracts'
import { copyContext } from '../setup/copyContext'

export type NativeSite = {
  reference: DirectUse
  arg: ts.StringLiteralLike
  base: string
  qualifier: string
  key: string
}

function keyArgument(node: ts.Node) {
  if (ts.isCallExpression(node)) return node.arguments[0]
  if (!ts.isJsxOpeningElement(node) && !ts.isJsxSelfClosingElement(node)) return
  const prop = node.attributes.properties.find(
    (prop) => ts.isJsxAttribute(prop) && prop.name.getText() === 'i18nKey',
  )
  if (!prop || !ts.isJsxAttribute(prop)) return
  const value = prop.initializer
  return value && ts.isJsxExpression(value) ? value.expression : value
}

function indirectLookup(node: ts.Node) {
  const options = ['count', 'context', 'returnObjects', 'ordinal']
  if (ts.isCallExpression(node)) {
    return node.arguments
      .slice(1)
      .some(
        (arg) =>
          ts.isObjectLiteralExpression(arg) &&
          arg.properties.some(
            (prop) => prop.name && options.includes(prop.name.getText().replace(/['"]/g, '')),
          ),
      )
  }
  if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node))
    return node.attributes.properties.some(
      (prop) => ts.isJsxAttribute(prop) && [...options, 'tOptions'].includes(prop.name.getText()),
    )
  return false
}

export function nativeUsage(settings: NativeSettings) {
  return (path: string, source: string, collect?: (site: NativeSite) => void): Reference[] => {
    const found: Reference[] = []
    if (!source.includes('i18next') && !source.includes('data-i18n-') && !/\.t\s*\(/.test(source))
      return found
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
    const program = localProgram(file)
    if (program.getSyntacticDiagnostics(file).length) throw Error('Cannot parse source file.')
    const checker = program.getTypeChecker()
    const resolve = nativeResolver(file, checker, settings)
    const binding = i18nextBindings(file, checker)
    function location(node: ts.Node) {
      const { line, character } = file.getLineAndCharacterOfPosition(node.getStart())
      return { path, line: line + 1, column: character + 1, component: copyContext(node).component }
    }
    function unresolved(node: ts.Node) {
      found.push({ ...location(node), prefix: '' })
    }
    function record(node: ts.Node, entry: NonNullable<ReturnType<typeof resolve>>) {
      const arg = keyArgument(node)
      if (
        !('key' in entry) ||
        !entry.key ||
        !entry.namespace ||
        entry.namespace.includes('.') ||
        !arg ||
        !ts.isStringLiteralLike(arg)
      )
        return unresolved(node)
      const key = entry.namespace + '.' + entry.key
      const qualifier = arg.text.includes(':') ? entry.namespace + ':' : ''
      const local = arg.text.slice(qualifier.length)
      const base = key.slice(0, -local.length)
      if (!base.endsWith('.') || !key.endsWith(local) || !arg.text.startsWith(qualifier))
        return unresolved(node)
      const context = copyContext(node)
      const reference = {
        ...location(node),
        key,
        role: context.tag ? context.role : undefined,
        raw: false,
        call: ts.isCallExpression(node) ? node.expression.getText() : entry.kind,
      }
      found.push(reference)
      collect?.({ reference, arg, base, qualifier, key })
      if (indirectLookup(node)) found.push({ ...location(node), prefix: key })
    }
    function checkBinding(node: ts.Expression) {
      const parent = node.parent
      if (ts.isShorthandPropertyAssignment(parent)) {
        const decl = checker.getShorthandAssignmentValueSymbol(parent)?.valueDeclaration
        if (
          decl &&
          (ts.isBindingElement(decl) || ts.isVariableDeclaration(decl)) &&
          ts.isIdentifier(decl.name)
        ) {
          const value = binding(decl.name)
          if (typeof value === 'object') unresolved(node)
        }
        return
      }
      const value = binding(node)
      if (value !== 'useTranslation' && typeof value !== 'object') return
      if (ts.isImportSpecifier(parent)) return
      if (typeof value === 'object') {
        const ns = value.hook.arguments[0]
        if (ns && ts.isArrayLiteralExpression(ns) && ns.elements.length !== 1)
          return unresolved(node)
        if (
          value.type === 'result' &&
          (ts.isPropertyAccessExpression(parent) || ts.isElementAccessExpression(parent)) &&
          parent.expression === node
        )
          return
      }
      if (ts.isBindingElement(parent) && parent.name === node) return
      if (ts.isVariableDeclaration(parent) && (parent.name === node || parent.initializer === node))
        return
      if (ts.isCallExpression(parent) && parent.expression === node) return
      if (
        ts.isJsxExpression(parent) &&
        ts.isJsxAttribute(parent.parent) &&
        parent.parent.name.getText() === 't' &&
        resolve(parent.parent.parent.parent)?.kind === 'Trans'
      )
        return
      unresolved(node)
    }
    function visit(node: ts.Node) {
      const entry = resolve(node)
      if (entry) record(node, entry)
      else if (
        ts.isCallExpression(node) &&
        ts.isPropertyAccessExpression(node.expression) &&
        node.expression.name.text === 't'
      )
        unresolved(node)
      if (ts.isJsxAttribute(node) && node.name.getText() === 'data-i18n-key') unresolved(node)
      if (
        ts.isImportSpecifier(node) &&
        (node.propertyName ?? node.name).text === 't' &&
        node.parent.parent.parent.moduleSpecifier.getText().slice(1, -1) === 'i18next'
      )
        unresolved(node)
      if (
        ts.isIdentifier(node) ||
        ts.isPropertyAccessExpression(node) ||
        ts.isElementAccessExpression(node)
      )
        checkBinding(node)
      ts.forEachChild(node, visit)
    }
    visit(file)
    return found
  }
}
