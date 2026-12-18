import { previewElement, previewLayout } from '../../src/features/setup-wizard/livePreview'
import { localeParts } from './urlTemplates'
import { contains, editSource, insert, parse, parser, type Edit } from './sourceEdits'

type Mode = 'plain' | 'mixed' | 'prefix'
const reserved = new Set([
  'locale',
  'effective',
  'getLocale',
  'setRequestLocale',
  'hasLocale',
  'NextIntlClientProvider',
  'LanguageSwitcher',
  'Inspection',
  'inspection',
  'routing',
  'notFound',
  'generateStaticParams',
  'params',
])
const regularImports =
  "import { NextIntlClientProvider } from 'next-intl'\nimport { getLocale } from 'next-intl/server'\n\n"
const switchImport = "import { LanguageSwitcher } from '../shared/i18n/LanguageSwitcher'\n"

export function mergeLayout(source: string, mode: Mode, live: boolean) {
  const ts = parser()
  const file = parse(source, 'layout.tsx')
  const routed = mode === 'prefix'
  const edits: Edit[] = []
  const parts = localeParts(live)
  const language = routed ? parts.language : 'locale'
  if (contains(file, (node) => ts.isIdentifier(node) && reserved.has(node.text))) return
  const statements = [...file.statements]
  const fn = statements.pop()
  if (
    !fn ||
    !ts.isFunctionDeclaration(fn) ||
    !fn.body ||
    fn.asteriskToken ||
    fn.typeParameters ||
    fn.type ||
    fn.parameters.length !== 1 ||
    !fn.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.DefaultKeyword)
  )
    return
  if (
    contains(fn, (node) => {
      if (!ts.isCallExpression(node)) return false
      const callee = node.expression
      const name = ts.isPropertyAccessExpression(callee) ? callee.name : callee
      return ts.isIdentifier(name) && /^use(?:[A-Z0-9]|$)/.test(name.text)
    })
  )
    return
  if (!statements.length && source.slice(0, fn.getStart()).trim()) return
  for (const row of statements) {
    if (ts.isImportDeclaration(row) && ts.isStringLiteral(row.moduleSpecifier)) {
      const module = row.moduleSpecifier
      if (module.text.startsWith('next-intl')) return
      if (routed && module.text === 'next/font/local') return
      if (routed && module.text.startsWith('.')) {
        if (!/^\.{1,2}\//.test(module.text) || module.getText().slice(1, -1) !== module.text) return
        edits.push(insert(module.getStart() + 1, module.text.startsWith('./') ? '.' : '../'))
      }
    } else if (
      mode === 'plain' &&
      ts.isFunctionDeclaration(row) &&
      row.name?.text === 'generateMetadata' &&
      row.body &&
      row.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword) &&
      !row.modifiers.some((mod) => mod.kind === ts.SyntaxKind.DefaultKeyword)
    )
      continue
    else if (!ts.isVariableStatement(row) || !(row.declarationList.flags & ts.NodeFlags.Const))
      return
  }
  if (
    routed &&
    contains(
      file,
      (node) =>
        node.kind === ts.SyntaxKind.ImportKeyword ||
        ts.isMetaProperty(node) ||
        (ts.isIdentifier(node) && ['require', '__dirname', '__filename'].includes(node.text)),
    )
  )
    return
  const param = fn.parameters[0]!
  if (
    !ts.isObjectBindingPattern(param.name) ||
    (mode !== 'plain' && param.name.elements.length !== 1) ||
    !param.type ||
    param.initializer ||
    param.questionToken
  )
    return
  const slots = new Map<string, number>()
  for (const entry of param.name.elements) {
    if (
      !ts.isIdentifier(entry.name) ||
      entry.propertyName ||
      entry.initializer ||
      entry.dotDotDotToken ||
      slots.has(entry.name.text)
    )
      return
    slots.set(entry.name.text, 0)
  }
  if (!slots.has('children')) return
  const statement = fn.body.statements.at(-1)
  if (
    !statement ||
    !ts.isReturnStatement(statement) ||
    !statement.expression ||
    !fn.body.statements.slice(0, -1).every((row) => ts.isVariableStatement(row))
  )
    return
  let html = statement.expression
  while (ts.isParenthesizedExpression(html)) html = html.expression
  if (!ts.isJsxElement(html) || html.openingElement.tagName.getText() !== 'html') return
  const bodies = html.children
    .filter(ts.isJsxElement)
    .filter((node) => node.openingElement.tagName.getText() === 'body')
  const body = bodies[0]
  if (!body || bodies.length !== 1) return
  contains(body, (node) => {
    if (
      ts.isJsxExpression(node) &&
      node.expression &&
      ts.isIdentifier(node.expression) &&
      slots.has(node.expression.text) &&
      !ts.isJsxAttribute(node.parent)
    )
      slots.set(node.expression.text, slots.get(node.expression.text)! + 1)
    return false
  })
  if ([...slots.values()].some((count) => count !== 1)) return
  const attrs = html.openingElement.attributes.properties
  if (attrs.some(ts.isJsxSpreadAttribute)) return
  const langs = attrs.filter(ts.isJsxAttribute).filter((attr) => attr.name.getText() === 'lang')
  if (langs.length > 1) return
  const lang = langs[0]
  if (lang) {
    if (!lang.initializer || !ts.isStringLiteral(lang.initializer)) return
    edits.push({
      start: lang.initializer.getStart(),
      end: lang.initializer.end,
      text: '{' + language + '}',
    })
  } else edits.push(insert(html.openingElement.tagName.end, ' lang={' + language + '}'))
  if (!fn.modifiers.some((mod) => mod.kind === ts.SyntaxKind.AsyncKeyword)) {
    const keyword = fn.getChildren().find((child) => child.kind === ts.SyntaxKind.FunctionKeyword)
    if (!keyword) return
    edits.push(insert(keyword.getStart(), 'async '))
  }
  if (routed) {
    edits.push(insert(param.name.elements[0]!.end, ', params'))
    edits.push(
      insert(param.type.getStart(), '('),
      insert(param.type.end, ') & {params: Promise<{locale: string}>}'),
    )
  }
  const imports = routed ? parts.imports : (mode === 'mixed' ? switchImport : '') + regularImports
  const setup = routed
    ? parts.setup.trim()
    : 'const locale = await getLocale()' + (live ? '\n  ' + previewLayout().trim() : '')
  edits.push(
    insert(0, imports),
    insert(statement.getStart(), setup + '\n  '),
    insert(
      body.openingElement.end,
      '<NextIntlClientProvider>' + (mode === 'mixed' ? '<LanguageSwitcher />' : ''),
    ),
    insert(
      body.closingElement.getStart(),
      '</NextIntlClientProvider>' + (live ? previewElement : ''),
    ),
  )
  const result = editSource(source, edits)
  parse(result, 'layout.tsx')
  return result
}

export function validLayoutUndo(source: string, updated: string, routed = false) {
  try {
    const mode = routed
      ? 'prefix'
      : updated.startsWith('import { LanguageSwitcher }')
        ? 'mixed'
        : 'plain'
    return (
      mergeLayout(source, mode, updated.includes('</NextIntlClientProvider>' + previewElement)) ===
      updated
    )
  } catch {
    return false
  }
}

export function matchesLayout(source: string, mode: Mode, live: boolean) {
  const parts = localeParts(live)
  const imports =
    mode === 'prefix' ? parts.imports : (mode === 'mixed' ? switchImport : '') + regularImports
  return (
    source.startsWith(imports) &&
    source.includes(mode === 'prefix' ? parts.setup.trim() : 'const locale = await getLocale()') &&
    source.includes('<NextIntlClientProvider>') &&
    source.includes('</NextIntlClientProvider>') &&
    (!live || source.includes(previewElement))
  )
}
