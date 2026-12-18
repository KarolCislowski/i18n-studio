import { dynamicExport } from './dynamicConfig'
import type { Expression } from 'typescript'
import { parse, parser, editSource, contains } from './sourceEdits'
import { nextConfigSource, wrapSettings } from '../../src/features/setup-wizard/integrationPlan'
import { urlConfig } from './urlTemplates'
import { validBasePath } from '../../src/features/setup-wizard/urlPath'

const keys = new Set([
  'reactStrictMode',
  'poweredByHeader',
  'images',
  'compress',
  'devIndicators',
  'compiler',
  'transpilePackages',
  'productionBrowserSourceMaps',
  'typedRoutes',
  'output',
  'serverExternalPackages',
  'logging',
  'allowedDevOrigins',
  'generateEtags',
  'reactCompiler',
  'typescript',
  'optimizePackageImports',
])
const binding = "const studioNextConfig: import('next').NextConfig ="

export function configExport(source: string, allowDynamic = true) {
  const ts = parser()
  if (source.includes(binding)) return
  const file = parse(source, 'next.config.ts')
  if (
    contains(
      file,
      (node) =>
        ts.isIdentifier(node) &&
        ['studioNextConfig', 'createNextIntlPlugin', 'studioRules', 'withNextIntl'].includes(
          node.text,
        ),
    )
  )
    return
  return staticExport(file) ?? (allowDynamic ? dynamicExport(file, keys) : undefined)
}

function staticExport(file: import('typescript').SourceFile) {
  const ts = parser()
  const source = file.text
  const statements = [...file.statements]
  const last = statements.pop()
  if (
    !last ||
    !ts.isExportAssignment(last) ||
    last.isExportEquals ||
    !source.startsWith('export default ', last.getStart())
  )
    return
  let expression = last.expression
  if (ts.isIdentifier(expression)) {
    const declaration = statements.pop()
    if (
      !declaration ||
      !ts.isVariableStatement(declaration) ||
      !(declaration.declarationList.flags & ts.NodeFlags.Const) ||
      declaration.declarationList.declarations.length !== 1
    )
      return
    const variable = declaration.declarationList.declarations[0]!
    if (
      !ts.isIdentifier(variable.name) ||
      variable.name.text !== expression.text ||
      !variable.initializer
    )
      return
    expression = variable.initializer
  }
  if (!statements.every((row) => ts.isImportDeclaration(row) && row.importClause?.isTypeOnly))
    return
  if (ts.isSatisfiesExpression(expression)) expression = expression.expression
  if (!ts.isObjectLiteralExpression(expression)) return
  function literal(node: Expression): boolean {
    if (ts.isArrayLiteralExpression(node)) return node.elements.every(literal)
    if (ts.isObjectLiteralExpression(node))
      return node.properties.every(
        (field) =>
          ts.isPropertyAssignment(field) &&
          (ts.isIdentifier(field.name) || ts.isStringLiteral(field.name)) &&
          literal(field.initializer),
      )
    return (
      ts.isStringLiteral(node) ||
      ts.isNumericLiteral(node) ||
      [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(
        node.kind,
      )
    )
  }
  if (!literal(expression)) return
  for (const field of expression.properties) {
    if (
      !ts.isPropertyAssignment(field) ||
      (!ts.isIdentifier(field.name) && !ts.isStringLiteral(field.name)) ||
      !keys.has(field.name.text)
    )
      return
    if (
      field.name.text === 'output' &&
      (!ts.isStringLiteral(field.initializer) || field.initializer.text !== 'standalone')
    )
      return
  }
  return last.getStart()
}

function suffix(template: string, prefix: string) {
  return '\n\n' + wrapSettings(template).replace('export default', prefix)
}

function exportPrefix(source: string, start: number) {
  return source.startsWith('module.exports =', start) ? 'module.exports =' : 'export default'
}

export function mergeConfig(source: string, template: string) {
  const start = configExport(source)
  if (start === undefined) throw Error('Unsupported Next.js configuration')
  const prefix = exportPrefix(source, start)
  return editSource(source, [
    { start, end: start + prefix.length, text: binding },
    { start: source.length, end: source.length, text: suffix(template, prefix) },
  ])
}

export function matchesConfig(source: string, template: string) {
  if (source === template) return true
  const prefix = source.endsWith(suffix(template, 'module.exports ='))
    ? 'module.exports ='
    : 'export default'
  const tail = suffix(template, prefix)
  if (!source.endsWith(tail)) return false
  try {
    const original = source.slice(0, -tail.length).replace(binding, prefix)
    return mergeConfig(original, template) === source
  } catch {
    return false
  }
}

export function validConfigUndo(original: string, updated: string) {
  try {
    // Only generated options determine the template. User comments may mention any option.
    const start = configExport(original)
    if (start === undefined) return false
    const generatedStart = original.length + binding.length - exportPrefix(original, start).length
    const normalized = updated.slice(generatedStart).replaceAll('\r\n', '\n')
    const basePath = /^  basePath: "([^"]+)",$/m.exec(normalized)?.[1]
    if (basePath && !validBasePath(basePath)) return false
    const directory = normalized.includes("createNextIntlPlugin('./src/")
      ? 'src/shared/i18n'
      : 'shared/i18n'
    const live = normalized.includes('studioRules()')
    const template = normalized.includes('skipProxyUrlNormalize:')
      ? urlConfig(directory, {
          ...(basePath ? { basePath } : {}),
          ...(live ? { livePreview: true } : {}),
        })
      : nextConfigSource(directory, live)
    return mergeConfig(original, template) === updated
  } catch {
    return false
  }
}
