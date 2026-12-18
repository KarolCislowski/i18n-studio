import ts from 'typescript'
import { localTranslators, namespaceOf, translatorFactory } from '../../../packages/cli/src/jsx'

export function translatorDiagnostic(child: ts.Node, checker: ts.TypeChecker, key: string) {
  const available = localTranslators(child, checker)
  const matching = available.filter(
    ({ namespace }) => !namespace || key.startsWith(namespace + '.'),
  )
  if (matching.length > 1)
    return (
      'Multiple translators match this key: ' +
      matching.map((item) => item.name).join(', ') +
      '. Choose the translator manually.'
    )
  if (matching.length)
    return 'A translator is available. Check the selected arguments and where the label is defined.'
  if (available.length) {
    const suffix = key.split('.').at(-1)
    const examples = available.map(({ namespace }) => namespace + '.' + suffix)
    return (
      'No translator matches this key. Check the namespace. Example keys: ' +
      examples.join(', ') +
      '.'
    )
  }
  const symbols = checker.getSymbolsInScope(child, ts.SymbolFlags.Value)
  for (const symbol of symbols) {
    const decl = symbol.valueDeclaration
    if (!decl || !ts.isVariableDeclaration(decl) || !decl.initializer) continue
    const call = ts.isAwaitExpression(decl.initializer)
      ? decl.initializer.expression
      : decl.initializer
    if (
      ts.isCallExpression(call) &&
      translatorFactory(call, checker) &&
      namespaceOf(call, checker) === undefined
    )
      return (
        'The translator ' +
        symbol.name +
        ' has a dynamic namespace. Use a literal namespace or connect the key manually.'
      )
  }
  if (symbols.some((symbol) => symbol.name === 't'))
    return 'This scope already uses “t”. Check the existing translator or wire the key manually.'
  for (let parent = child.parent; parent; parent = parent.parent) {
    if (!ts.isFunctionLike(parent)) continue
    if (ts.isCallExpression(parent.parent))
      return 'Cannot add a translator inside this callback. Declare it in the exported component before the callback.'
    break
  }
  return 'Cannot safely add a translator here. Check the exported component, directives and local names.'
}
