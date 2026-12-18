import ts from 'typescript'
import { replacement, sourceQuote, visitLabels } from '../../../packages/cli/src/jsx.ts'

function directive(statement: ts.Statement) {
  return ts.isExpressionStatement(statement) && ts.isStringLiteral(statement.expression)
    ? statement.expression.text
    : undefined
}

function componentOf(node: ts.Node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (!ts.isFunctionLike(parent)) continue
    if (
      ts.isFunctionDeclaration(parent) &&
      ts.isSourceFile(parent.parent) &&
      parent.name &&
      /^[A-Z]/.test(parent.name.text) &&
      parent.body &&
      !parent.asteriskToken &&
      parent.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
    )
      return parent
    return
  }
}

export function translatorInsertion(child: ts.JsxChild, source: string) {
  const component = componentOf(child)
  const body = component?.body
  if (
    !component ||
    !body ||
    !body.statements.length ||
    directive(body.statements[0]!) !== undefined
  )
    return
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
  // Do not introduce shadowing or reinterpret a custom next-intl binding.
  if (
    source.includes('next-intl') ||
    source.includes('\\u') ||
    new RegExp('\\b' + factory + '\\b').test(source) ||
    /\bt\b/.test(component.getText())
  )
    return
  const newline = source.includes('\r\n') ? '\r\n' : '\n'
  const quote = sourceQuote(file)
  const style = file.statements.find((s) => ts.isImportDeclaration(s) || directive(s) !== undefined)
  const importLine =
    'import { ' +
    factory +
    ' } from ' +
    quote +
    moduleName +
    quote +
    (style?.getText().endsWith(';') ? ';' : '')
  const translator =
    'const t = ' +
    (asyncComponent ? 'await ' : '') +
    factory +
    '()' +
    (body.statements[0]!.getText().endsWith(';') ? ';' : '')
  const indent =
    source.slice(0, body.statements[0]!.getStart()).split('\n').at(-1)?.match(/^\s*/)?.[0] || '  '
  const start = body.getStart() + 1
  const imports = importLine + newline
  const binding =
    newline +
    indent +
    translator +
    (source[start] === '\n' || source[start] === '\r' ? '' : newline + indent)
  return { quote, importAt, imports, start, binding, importLine, translator, newline }
}

function insertion(
  child: ts.JsxChild,
  source: string,
  key: string,
  bindings?: Record<string, string>,
) {
  const insert = translatorInsertion(child, source)
  if (!insert) return
  const { importAt, imports, start, binding, importLine, translator, newline } = insert
  const file = child.getSourceFile()
  const prepared =
    source.slice(0, importAt) +
    imports +
    source.slice(importAt, start) +
    binding +
    source.slice(start)
  const change = replacement(
    prepared,
    child.getStart() + imports.length + binding.length,
    key,
    bindings,
  )
  if (!change) return
  return {
    ...change,
    after: [importLine, translator, change.after].join(newline),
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
    (_, child) => {
      if (child.getStart() === offset) result = insertion(child, source, key, bindings)
    },
    undefined,
    bindings ? 'bound' : 'preview',
  )
  return result
}
