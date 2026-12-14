import ts from 'typescript'
import { skipsStaticText, isStaticCopy } from './staticText.js'

// Resolve local bindings without reading the consumer's filesystem or loading its type graph.
function localChecker(file: ts.SourceFile) {
  const options: ts.CompilerOptions = {
    noLib: true,
    noResolve: true,
    types: [],
    jsx: ts.JsxEmit.Preserve,
  }
  const host = ts.createCompilerHost(options)
  host.getSourceFile = (name) => (name === file.fileName ? file : undefined)
  return ts.createProgram([file.fileName], options, host).getTypeChecker()
}

function literal(node: ts.Expression | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined
}

function namespaceOf(factory: ts.CallExpression, checker: ts.TypeChecker) {
  if (!ts.isIdentifier(factory.expression)) return
  const binding = checker.getSymbolAtLocation(factory.expression)?.declarations?.[0]
  if (!binding || !ts.isImportSpecifier(binding)) return
  const declaration = binding.parent.parent.parent
  if (!ts.isImportDeclaration(declaration) || !ts.isStringLiteral(declaration.moduleSpecifier))
    return
  const moduleName = declaration.moduleSpecifier.text
  const name = (binding.propertyName ?? binding.name).text
  const [arg] = factory.arguments
  if (moduleName === 'next-intl' && name === 'useTranslations') return arg ? literal(arg) : ''
  if (moduleName === 'next-intl/server' && name === 'getTranslations') {
    if (!arg || ts.isStringLiteralLike(arg)) return arg ? arg.text : ''
  } else if (moduleName !== 'next-intl' || name !== 'createTranslator') return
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
  if (!call || !ts.isCallExpression(call) || !ts.isIdentifier(call.expression)) return
  const key = literal(call.arguments[0])
  if (!key) return
  const init = constantValue(call.expression, checker)
  const factory = init && ts.isAwaitExpression(init) ? init.expression : init
  if (!factory || !ts.isCallExpression(factory)) return
  const namespace = namespaceOf(factory, checker)
  if (namespace !== undefined) return namespace ? namespace + '.' + key : key
}

function onlyChild(element: ts.JsxElement) {
  const { tagName, attributes } = element.openingElement
  if (!ts.isIdentifier(tagName) || !/^\p{Ll}/u.test(tagName.text)) return
  if (
    attributes.properties.some(
      (attr) =>
        ts.isJsxAttribute(attr) &&
        ['data-i18n-key', 'data-i18n-static'].includes(attr.name.getText()),
    )
  )
    return
  const children = element.children.filter((child) => !ts.isJsxText(child) || child.text.trim())
  return children.length === 1 ? children[0] : undefined
}

export default function instrument(source: string): string {
  const file = ts.createSourceFile(
    'component.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  let checker: ts.TypeChecker | undefined
  const edits: { position: number; attribute: string }[] = []
  const hasTranslator = source.includes('next-intl')
  function visit(node: ts.Node, skipStatic = false) {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement
      skipStatic = skipStatic || skipsStaticText(opening)
      const child = onlyChild(node)
      const position = opening.tagName.end
      if (child && !skipStatic && isStaticCopy(child)) {
        edits.push({ position, attribute: 'data-i18n-static=""' })
      } else if (hasTranslator && child && ts.isJsxExpression(child) && child.expression) {
        const key = translationKey(child.expression, (checker ??= localChecker(file)))
        if (key) edits.push({ position, attribute: 'data-i18n-key={' + JSON.stringify(key) + '}' })
      }
    }
    ts.forEachChild(node, (child) => visit(child, skipStatic))
  }
  visit(file)
  for (const { position, attribute } of edits.reverse()) {
    source = source.slice(0, position) + ' ' + attribute + source.slice(position)
  }
  return source
}
