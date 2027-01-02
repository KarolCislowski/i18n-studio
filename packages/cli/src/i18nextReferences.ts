import ts from 'typescript'
import { i18nextBindings } from './i18nextBindings.js'

export type NativeSettings = {
  options: Record<string, string | string[] | false | Record<string, string[]>>
  uncertain: boolean
  initialized: boolean
}
function literal(node: ts.Expression | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined
}
function fields(options: ts.Expression | undefined) {
  const result = new Map<string, ts.Expression>()
  if (!options) return result
  if (!ts.isObjectLiteralExpression(options)) return
  for (const prop of options.properties) {
    if (!prop.name || ts.isComputedPropertyName(prop.name)) return
    const name = ts.isStringLiteral(prop.name) ? prop.name.text : prop.name.getText()
    if (!['ns', 'keyPrefix', 'nsSeparator', 'keySeparator', 'i18n', 'nsMode'].includes(name))
      continue
    if (result.has(name) || !ts.isPropertyAssignment(prop)) return
    result.set(name, prop.initializer)
  }
  return result
}
function target(
  settings: NativeSettings,
  checker: ts.TypeChecker,
  key: string | undefined,
  hook?: ts.CallExpression,
  options?: ts.Expression,
  ns?: ts.Expression,
) {
  if (!key) return { reason: 'Dynamic key' }
  if (settings.uncertain) return { reason: 'Check i18next settings' }
  const { defaultNS, ns: configured, keySeparator = '.', nsSeparator = ':' } = settings.options
  const args = hook?.arguments
  const bound = fields(args?.[1])
  const overrides = fields(options)
  if (
    !bound ||
    !overrides ||
    [bound, overrides].some((map) =>
      ['i18n', 'nsMode', 'keySeparator', 'nsSeparator'].some((name) => map.has(name)),
    )
  )
    return { reason: 'Dynamic or custom options' }
  const prefixNode = overrides.get('keyPrefix') ?? bound.get('keyPrefix')
  const prefix = literal(prefixNode)
  if (prefixNode && prefix === undefined) return { reason: 'Dynamic key prefix' }
  const explicit = ns ?? overrides.get('ns')
  if (explicit && ts.isArrayLiteralExpression(explicit) && explicit.elements.length !== 1)
    return { reason: 'Ambiguous namespace' }
  const first = args?.[0]
  const omitted =
    first &&
    ts.isIdentifier(first) &&
    first.text === 'undefined' &&
    !checker.getSymbolAtLocation(first)?.declarations?.length
  const scope = explicit ?? (omitted ? undefined : first)
  const fallback =
    defaultNS ?? (Array.isArray(configured) ? configured[0] : configured) ?? 'translation'
  let namespace = scope
    ? literal(ts.isArrayLiteralExpression(scope) ? scope.elements[0] : scope)
    : fallback
  if (prefix) {
    if (
      typeof keySeparator !== 'string' ||
      (typeof nsSeparator === 'string' && key.includes(nsSeparator))
    )
      return { reason: 'Ambiguous key prefix' }
    key = prefix + keySeparator + key
  }
  if (typeof nsSeparator === 'string' && nsSeparator && key.includes(nsSeparator)) {
    const parts = key.split(nsSeparator)
    if (nsSeparator === keySeparator || parts.length !== 2 || !parts[1])
      return { reason: 'Ambiguous namespace' }
    namespace = parts[0]
    key = parts[1]
  } else if (!scope && !settings.initialized) return { reason: 'Check default namespace' }
  if (typeof namespace !== 'string' || !namespace) return { reason: 'Dynamic namespace' }
  return { namespace, key }
}

export function nativeResolver(
  file: ts.SourceFile,
  checker: ts.TypeChecker,
  settings: NativeSettings,
) {
  const resolve = i18nextBindings(file, checker)
  function trans(node: ts.JsxOpeningElement | ts.JsxSelfClosingElement) {
    const props = new Map<string, ts.Expression>()
    for (const prop of node.attributes.properties) {
      if (!ts.isJsxAttribute(prop)) return { reason: 'Dynamic Trans props' }
      const name = prop.name.getText()
      if (!['i18nKey', 'ns', 't', 'i18n', 'tOptions'].includes(name)) continue
      const value = prop.initializer
      const expr = value && ts.isJsxExpression(value) ? value.expression : value
      if (!expr || props.has(name) || name === 'i18n') return { reason: 'Ambiguous Trans props' }
      props.set(name, expr)
    }
    const translator = props.get('t')
    const binding = translator && resolve(translator)
    const hook =
      typeof binding === 'object' && binding.type === 'translator' ? binding.hook : undefined
    if (translator && !hook) return { reason: 'Unknown translator' }
    return target(
      settings,
      checker,
      literal(props.get('i18nKey')),
      hook,
      props.get('tOptions'),
      props.get('ns'),
    )
  }
  return function resolveReference(node: ts.Node) {
    if (ts.isCallExpression(node)) {
      const binding = resolve(node.expression)
      if (binding === 'ambiguous') return { kind: 't', reason: 'Ambiguous translator' } as const
      if (typeof binding === 'object' && binding.type === 'translator') {
        const args = node.arguments
        return {
          kind: 't' as const,
          ...target(
            settings,
            checker,
            literal(args[0]),
            binding.hook,
            literal(args[1]) !== undefined ? args[2] : args[1],
          ),
        }
      }
    }
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      !ts.isJsxNamespacedName(node.tagName) &&
      resolve(node.tagName) === 'Trans'
    ) {
      return { kind: 'Trans' as const, ...trans(node) }
    }
  }
}

export function nativeTranslators(
  child: ts.Node,
  checker: ts.TypeChecker,
  settings: NativeSettings,
) {
  const file = child.getSourceFile()
  const binding = i18nextBindings(file, checker)
  const matches: { name: string; prefix: string }[] = []
  for (const symbol of checker.getSymbolsInScope(child, ts.SymbolFlags.Value)) {
    const decl = symbol.valueDeclaration
    if (
      !decl ||
      decl.end > child.pos ||
      !(ts.isVariableDeclaration(decl) || ts.isBindingElement(decl)) ||
      !ts.isIdentifier(decl.name)
    )
      continue
    const value = binding(decl.name)
    if (value === 'ambiguous') return
    if (typeof value !== 'object' || value.type !== 'translator') continue
    const hook = value.hook
    if (
      hook.arguments.length > 2 ||
      (hook.arguments[0] &&
        ts.isArrayLiteralExpression(hook.arguments[0]) &&
        hook.arguments[0].elements.length !== 1)
    )
      return
    const scope = target(settings, checker, '_', hook)
    if (!scope.key) return

    // Resolving a one-character key also gives us the prefix used for direct calls.
    matches.push({ name: decl.name.text, prefix: (scope.namespace + '.' + scope.key).slice(0, -2) })
  }
  return matches
}
