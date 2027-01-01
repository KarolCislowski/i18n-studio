import { createRequire } from 'node:module'
import { posix } from 'node:path'
import type ts from 'typescript'
import { sourceProgram } from '../../../../packages/cli/src/sourceProgram'
import { localeCode } from '../../src/shared/localeCode'

export type Resource = { locale: string; namespace: string; path: string }
type Value = string | string[] | false | Record<string, string[]>
export type Settings = {
  options: Record<string, Value>
  imports: Resource[]
  warnings: string[]
  standard?: boolean
  uncertain?: boolean
  directory?: string
}

export function namespace(value: string) {
  return /^[\w][\w.-]{0,99}$/.test(value)
}

export function parseSettings(path: string, source: string): Settings[] {
  const ts = createRequire(import.meta.url)('typescript') as typeof import('typescript')
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  if (sourceProgram(ts, file).getSyntacticDiagnostics(file).length) throw Error('Invalid source')
  const instances = new Set<string>()
  const json = new Map<string, string>()
  const constants = new Map<string, ts.Expression>()
  for (const node of file.statements) {
    if (
      ts.isImportDeclaration(node) &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !node.importClause?.isTypeOnly
    ) {
      const name = node.importClause?.name?.text
      const spec = node.moduleSpecifier.text
      if (name && spec === 'i18next') instances.add(name)
      if (name && spec.startsWith('.') && spec.endsWith('.json'))
        json.set(name, posix.join(posix.dirname(path), spec))
    }
    if (ts.isVariableStatement(node) && node.declarationList.flags & ts.NodeFlags.Const)
      for (const decl of node.declarationList.declarations)
        if (ts.isIdentifier(decl.name) && decl.initializer)
          constants.set(decl.name.text, decl.initializer)
  }
  function resolve(value: ts.Expression, depth = 0): ts.Expression {
    if (depth > 12) throw Error('Indirect expression')
    if (ts.isIdentifier(value)) {
      const ref = constants.get(value.text)
      if (ref) return resolve(ref, depth + 1)
    }
    if (
      ts.isParenthesizedExpression(value) ||
      ts.isAsExpression(value) ||
      ts.isSatisfiesExpression(value)
    )
      return resolve(value.expression, depth + 1)
    return value
  }
  function properties(value: ts.Expression) {
    const node = resolve(value)
    if (!ts.isObjectLiteralExpression(node)) throw Error('Expected object')
    const entries = new Map<string, ts.Expression>()
    for (const field of node.properties) {
      if (
        !(ts.isPropertyAssignment(field) || ts.isShorthandPropertyAssignment(field)) ||
        !(ts.isStringLiteral(field.name) || ts.isIdentifier(field.name)) ||
        entries.has(field.name.text)
      )
        throw Error('Dynamic property')
      entries.set(field.name.text, ts.isPropertyAssignment(field) ? field.initializer : field.name)
    }
    return entries
  }
  function literal(value: ts.Expression) {
    const node = resolve(value)
    if (!ts.isStringLiteralLike(node) || node.text.length > 200) throw Error('Expected literal')
    return node.text
  }
  function list(value: ts.Expression, valid: (name: string) => unknown) {
    const node = resolve(value)
    const result = ts.isArrayLiteralExpression(node) ? node.elements.map(literal) : [literal(node)]
    if (!result.every(valid)) throw Error('Unsupported list')
    return result
  }
  function option(key: string, node: ts.Expression): Value {
    if (node.kind === ts.SyntaxKind.FalseKeyword && key !== 'ns') return false
    if (key === 'fallbackLng' && ts.isObjectLiteralExpression(node)) {
      const entries = [...properties(node)].map(([name, value]) => {
        if (name !== 'default' && !localeCode(name)) throw Error('Invalid fallback')
        return [name, list(value, localeCode)]
      })
      return Object.fromEntries(entries)
    }
    if (key === 'ns' || key === 'fallbackLng') {
      const values = list(node, key === 'ns' ? namespace : localeCode)
      return ts.isArrayLiteralExpression(node) ? values : values[0]!
    }
    const text = literal(node)
    if (key === 'defaultNS' ? !namespace(text) : text.length > 8) throw Error('Unsupported option')
    return text
  }
  function read(input: ts.Expression | undefined) {
    const result: Settings = { options: {}, imports: [], warnings: [] }
    if (!input) throw Error('Missing options')
    let fields
    try {
      fields = properties(input)
    } catch {
      result.uncertain = true
      result.warnings.push('Review dynamic initialization in ' + path + '.')
      return result
    }
    result.standard = !fields.has('backend') && !fields.has('nsMode')
    for (const [key, value] of fields) {
      try {
        if (key === 'resources') {
          const files: Resource[] = []
          for (const [locale, group] of properties(value)) {
            if (!localeCode(locale)) throw Error('Unsupported locale')
            for (const [name, ref] of properties(group)) {
              const binding = resolve(ref)
              const target = ts.isIdentifier(binding) && json.get(binding.text)
              if (!target || !namespace(name)) throw Error('Expected JSON imports')
              files.push({ locale, namespace: name, path: target })
            }
          }
          result.imports = files
        } else if (key === 'backend') {
          const load = properties(value).get('loadPath')
          const match = load && /^\/([\w/-]+)\/\{\{lng\}\}\/\{\{ns\}\}\.json$/.exec(literal(load))
          if (!match || match[1]!.split('/').some((part) => !part))
            throw Error('Unsupported backend')
          result.directory = 'public/' + match[1]
        } else if (
          ['defaultNS', 'ns', 'keySeparator', 'nsSeparator', 'fallbackLng'].includes(key)
        ) {
          result.options[key] = option(key, resolve(value))
        }
      } catch {
        if (['ns', 'defaultNS', 'nsSeparator', 'keySeparator'].includes(key))
          result.uncertain = true
        result.warnings.push(
          'Review ' + (key === 'backend' ? 'backend.loadPath' : key) + ' in ' + path + '.',
        )
      }
    }
    return result
  }
  const results: Settings[] = []
  function visit(node: ts.Node) {
    if (ts.isFunctionLike(node) || ts.isBlock(node)) return
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'init'
    ) {
      let target = node.expression.expression
      const plugin =
        ts.isCallExpression(target) &&
        ts.isPropertyAccessExpression(target.expression) &&
        ts.isIdentifier(target.expression.expression) &&
        target.expression.name.text === 'use' &&
        target.arguments.length === 1 &&
        target.arguments[0]?.getText(file) === 'initReactI18next' &&
        file.statements.some((statement) => {
          if (
            !ts.isImportDeclaration(statement) ||
            !ts.isStringLiteral(statement.moduleSpecifier) ||
            statement.moduleSpecifier.text !== 'react-i18next' ||
            statement.importClause?.isTypeOnly
          )
            return false
          const bindings = statement.importClause?.namedBindings
          return (
            bindings &&
            ts.isNamedImports(bindings) &&
            bindings.elements.some(
              (item) =>
                !item.isTypeOnly && !item.propertyName && item.name.text === 'initReactI18next',
            )
          )
        })
      while (
        ts.isCallExpression(target) &&
        ts.isPropertyAccessExpression(target.expression) &&
        target.expression.name.text === 'use'
      )
        target = target.expression.expression
      if (ts.isIdentifier(target) && instances.has(target.text)) {
        const result = read(node.arguments[0])
        if (!plugin) result.standard = false
        results.push(result)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return results
}
