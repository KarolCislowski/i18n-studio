import { nativeResolver } from './i18nextReferences.js'
import { sourceProgram } from './sourceProgram.js'
import { dataLabels } from './dataLabels.js'
import { traceLabel, replaceLabel } from './labelOrigin.js'
import { bindingFor, selectedArguments } from './bindings.js'
import type { Binding } from './location.js'
import { uiLabels } from './uiLabels.js'
import { translatedAttributes } from './attributes.js'
import ts from 'typescript'
import { skipsStaticText, isStaticCopy } from './staticText.js'

// Resolve local bindings without reading the consumer's filesystem or loading its type graph.
export function localProgram(file: ts.SourceFile) {
  return sourceProgram(ts, file)
}

function localChecker(file: ts.SourceFile) {
  return localProgram(file).getTypeChecker()
}

function literal(node: ts.Expression | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined
}

export function translatorFactory(factory: ts.CallExpression, checker: ts.TypeChecker) {
  if (!ts.isIdentifier(factory.expression)) return
  const binding = checker.getSymbolAtLocation(factory.expression)?.declarations?.[0]
  if (!binding || !ts.isImportSpecifier(binding)) return
  const declaration = binding.parent.parent.parent
  if (!ts.isImportDeclaration(declaration) || !ts.isStringLiteral(declaration.moduleSpecifier))
    return
  const moduleName = declaration.moduleSpecifier.text
  const name = (binding.propertyName ?? binding.name).text
  if (
    (moduleName === 'next-intl' || moduleName === 'use-intl') &&
    (name === 'useTranslations' || name === 'createTranslator')
  )
    return name
  if (moduleName === 'next-intl/server' && name === 'getTranslations') return name
}

export function namespaceOf(factory: ts.CallExpression, checker: ts.TypeChecker) {
  const name = translatorFactory(factory, checker)
  const [arg] = factory.arguments
  if (name === 'useTranslations') return arg ? literal(arg) : ''
  if (name === 'getTranslations') {
    if (!arg || ts.isStringLiteralLike(arg)) return arg ? arg.text : ''
  } else if (name !== 'createTranslator') return
  if (!arg || !ts.isObjectLiteralExpression(arg)) return
  for (const property of [...arg.properties].reverse()) {
    if (ts.isSpreadAssignment(property) || ts.isComputedPropertyName(property.name)) return
    if (
      property.name.getText() === 'namespace' ||
      (ts.isStringLiteral(property.name) && property.name.text === 'namespace')
    ) {
      return ts.isPropertyAssignment(property) ? literal(property.initializer) : undefined
    }
  }
  return ''
}

function constantValue(identifier: ts.Identifier, checker: ts.TypeChecker) {
  const variable = checker.getSymbolAtLocation(identifier)?.valueDeclaration
  if (
    !variable ||
    !ts.isVariableDeclaration(variable) ||
    !ts.isVariableDeclarationList(variable.parent) ||
    !(variable.parent.flags & ts.NodeFlags.Const)
  )
    return
  return variable.initializer
}

function translationKey(expression: ts.Expression, checker: ts.TypeChecker) {
  const call = ts.isIdentifier(expression) ? constantValue(expression, checker) : expression
  if (!call || !ts.isCallExpression(call)) return
  const translator =
    ts.isPropertyAccessExpression(call.expression) && call.expression.name.text === 'rich'
      ? call.expression.expression
      : call.expression
  if (!ts.isIdentifier(translator)) return
  const key = literal(call.arguments[0])
  if (!key) return
  const init = constantValue(translator, checker)
  const factory = init && ts.isAwaitExpression(init) ? init.expression : init
  if (!factory || !ts.isCallExpression(factory)) return
  const namespace = namespaceOf(factory, checker)
  if (namespace !== undefined) return namespace ? namespace + '.' + key : key
}

function labelChildren(element: ts.JsxElement, labels: Set<string>) {
  const { tagName, attributes } = element.openingElement
  if (!ts.isIdentifier(tagName) || (!/^\p{Ll}/u.test(tagName.text) && !labels.has(tagName.text)))
    return
  if (
    attributes.properties.some(
      (attr) =>
        ts.isJsxAttribute(attr) &&
        ['data-i18n-key', 'data-i18n-static'].includes(attr.name.getText()),
    )
  )
    return
  const children = element.children.filter((child) => !ts.isJsxText(child) || child.text.trim())
  return children
}

function visitAttributes(
  node: ts.JsxOpeningElement | ts.JsxSelfClosingElement,
  checker: () => ts.TypeChecker,
  translated: (position: number, key: string, marker: string) => void,
) {
  const props = node.attributes.properties
  for (const [index, prop] of props.entries()) {
    if (!ts.isJsxAttribute(prop)) continue
    const name = prop.name.getText()
    if (!translatedAttributes.has(name)) continue
    const marker = 'data-i18n-' + name
    if (
      props.some((other, i) =>
        ts.isJsxSpreadAttribute(other)
          ? i > index
          : other.name.getText() === marker || (i > index && other.name.getText() === name),
      )
    )
      continue
    const value = prop.initializer
    if (!value || !ts.isJsxExpression(value) || !value.expression) continue
    const key = translationKey(value.expression, checker())
    if (key) translated(node.tagName.end, key, marker)
  }
}

export function visitReviewLabels(source: string, callback: Parameters<typeof visitLabels>[1]) {
  visitLabels(source, callback, undefined, 'review')
}

export function visitLabels(
  source: string,
  staticChild: (
    element: ts.JsxElement,
    child: ts.JsxChild,
    checker: () => ts.TypeChecker,
    binding?: Binding,
    last?: ts.JsxChild,
    literal?: ts.StringLiteralLike,
  ) => void,
  translated?: (position: number, key: string, marker: string) => void,
  mode: 'review' | 'preview' | 'bound' | 'instrument' | 'scan' = 'preview',
  native?: { defaultNS: string },
) {
  const file = ts.createSourceFile(
    'component.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let checker: ts.TypeChecker | undefined
  const labels = uiLabels(
    file,
    mode === 'bound' || mode === 'scan' || mode === 'review' ? 'review' : 'preview',
  )
  const resolve =
    native && translated && source.includes('react-i18next')
      ? nativeResolver(file, (checker ??= localChecker(file)), {
          options: native,
          initialized: true,
          uncertain: false,
        })
      : undefined
  const hasTranslator = translated && (source.includes('next-intl') || source.includes('use-intl'))
  function visit(node: ts.Node, skipStatic = false) {
    if (
      hasTranslator &&
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      ts.isIdentifier(node.tagName) &&
      /^\p{Ll}/u.test(node.tagName.text)
    ) {
      visitAttributes(node, () => (checker ??= localChecker(file)), translated)
    }
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      if (resolve?.(opening)?.kind === 'Trans') return
      skipStatic = skipStatic || skipsStaticText(opening)
      const children = labelChildren(node, labels)
      const child = children?.length === 1 ? children[0] : undefined
      if (
        resolve &&
        translated &&
        child &&
        ts.isIdentifier(opening.tagName) &&
        /^[a-z]/.test(opening.tagName.text)
      ) {
        const target = ts.isJsxExpression(child)
          ? child.expression
          : ts.isJsxElement(child)
            ? child.openingElement
            : child
        const ref = target && resolve(target)
        if (ref && 'key' in ref && ref.key && ref.namespace && !ref.namespace.includes('.')) {
          translated(opening.tagName.end, ref.namespace + '.' + ref.key, 'data-i18n-key')
          return
        }
      }
      const getChecker = () => (checker ??= localChecker(file))
      const binding =
        !skipStatic &&
        children?.length &&
        (mode === 'instrument' || mode === 'bound' || mode === 'scan')
          ? child &&
            ts.isJsxExpression(child) &&
            child.expression &&
            ts.isIdentifier(child.expression)
            ? traceLabel(child, getChecker())
            : bindingFor(children, getChecker)
          : undefined
      if (
        !binding &&
        !skipStatic &&
        (mode === 'scan' || mode === 'bound') &&
        child &&
        ts.isJsxExpression(child) &&
        child.expression
      ) {
        const targets = dataLabels(child.expression, getChecker())
        if (targets.length) {
          for (const { binding, literal } of targets)
            staticChild(node, child, getChecker, binding, undefined, literal)
        }
      }
      const position = opening.tagName.end
      if (binding && children?.[0]) {
        staticChild(node, children[0], getChecker, binding, children.at(-1))
      } else if (mode !== 'bound' && child && !skipStatic && isStaticCopy(child)) {
        staticChild(node, child, () => (checker ??= localChecker(file)))
      } else if (hasTranslator && child && ts.isJsxExpression(child) && child.expression) {
        const key = translationKey(child.expression, (checker ??= localChecker(file)))
        if (key) translated?.(position, key, 'data-i18n-key')
      }
    }
    ts.forEachChild(node, (child) => visit(child, skipStatic))
  }
  visit(file)
}

export function localTranslators(child: ts.Node, checker: ts.TypeChecker) {
  const matches = []
  for (const symbol of checker.getSymbolsInScope(child, ts.SymbolFlags.Value)) {
    const declaration = symbol.valueDeclaration
    if (
      !declaration ||
      !ts.isVariableDeclaration(declaration) ||
      declaration.end > child.pos ||
      !ts.isIdentifier(declaration.name)
    )
      continue
    const init = constantValue(declaration.name, checker)
    const factory = init && ts.isAwaitExpression(init) ? init.expression : init
    if (!factory || !ts.isCallExpression(factory)) continue
    const namespace = namespaceOf(factory, checker)
    if (namespace !== undefined) matches.push({ namespace, name: declaration.name.text })
  }
  return matches
}

export function translatorFor(child: ts.Node, checker: ts.TypeChecker, key: string, args?: string) {
  const matches = []
  for (const { namespace, name } of localTranslators(child, checker)) {
    if (namespace && !key.startsWith(namespace + '.')) continue
    const localKey = namespace ? key.slice(namespace.length + 1) : key
    matches.push(translatorCall(name, localKey, sourceQuote(child.getSourceFile()), args))
  }
  return matches.length === 1 ? matches[0] : undefined
}

export function sourceQuote(file: ts.SourceFile) {
  for (const statement of file.statements) {
    const literal = ts.isImportDeclaration(statement)
      ? statement.moduleSpecifier
      : ts.isExpressionStatement(statement)
        ? statement.expression
        : undefined
    if (literal && ts.isStringLiteral(literal)) return literal.getText(file)[0] === '"' ? '"' : "'"
  }
  return "'"
}

export function translatorCall(name: string, key: string, quote = "'", args?: string) {
  const quoted =
    quote === '"'
      ? JSON.stringify(key)
      : "'" + JSON.stringify(key).slice(1, -1).replaceAll("'", "\\'") + "'"
  return '{' + name + '(' + quoted + (args ? ', ' + args : '') + ')}'
}

export function labelEnd(child: ts.JsxChild) {
  return ts.isJsxText(child) ? child.getStart() + child.getText().trimEnd().length : child.end
}

export function replacement(
  source: string,
  offset: number,
  key: string,
  bindings?: Record<string, string>,
  resolveCall: typeof translatorFor = translatorFor,
) {
  let result:
    { updated: string; before: string; after: string; line: number; binding?: Binding } | undefined
  visitLabels(
    source,
    (element, child, checker, binding, last, literal) => {
      if (literal) {
        if (
          literal.getStart() !== offset ||
          !binding ||
          bindings?.$target !== 'definition' ||
          Object.keys(bindings).length !== 1
        )
          return
        const call = resolveCall(literal, checker(), key)
        if (!call) return
        const text = call.slice(1, -1)
        const context = literal.parent
        const before = context.getText()
        const after =
          source.slice(context.getStart(), offset) + text + source.slice(literal.end, context.end)
        result = {
          binding,
          before,
          after,
          updated: source.slice(0, offset) + text + source.slice(literal.end),
          line: literal.getSourceFile().getLineAndCharacterOfPosition(offset).line + 1,
        }
        return
      }
      if (child.getStart() === offset) {
        if (binding?.origin && bindings) {
          result = replaceLabel(source, child, checker(), binding, bindings, (site, args) =>
            resolveCall(site, checker(), key, args),
          )
          return
        }
        const args = binding && bindings && selectedArguments(binding, bindings)
        if (bindings && !args) return
        const call = resolveCall(child, checker(), key, args)
        if (call) {
          const end = labelEnd(last ?? child)
          const updated = source.slice(0, offset) + call + source.slice(end)
          const before = element.getText()
          const after =
            source.slice(element.getStart(), offset) + call + source.slice(end, element.end)
          result = {
            ...(binding ? { binding } : {}),
            updated,
            before,
            after,
            line: child.getSourceFile().getLineAndCharacterOfPosition(offset).line + 1,
          }
        }
      }
    },
    undefined,
    bindings ? 'bound' : 'preview',
  )
  return result
}
