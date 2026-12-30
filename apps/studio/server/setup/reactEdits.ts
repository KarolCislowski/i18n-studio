import { sourceProgram } from '../../../../packages/cli/src/sourceProgram'
import { createRequire } from 'node:module'
import type { Change } from './recovery'

export function editReactFile(path: string, source: string) {
  const ts = createRequire(import.meta.url)('typescript') as typeof import('typescript')
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  function imported(name: string, module: string) {
    return file.statements.some((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        !ts.isStringLiteral(statement.moduleSpecifier) ||
        statement.moduleSpecifier.text !== module ||
        statement.importClause?.isTypeOnly
      )
        return false
      const bindings = statement.importClause?.namedBindings
      return (
        bindings &&
        ts.isNamedImports(bindings) &&
        bindings.elements.some(
          (item) => !item.isTypeOnly && !item.propertyName && item.name.text === name,
        )
      )
    })
  }
  if (
    sourceProgram(ts, file).getSyntacticDiagnostics(file).length ||
    source.startsWith('#!') ||
    /StudioLanguages|studioVite|dev-i18n-studio|IntlProvider|use-intl/.test(source)
  )
    return
  if (path === 'src/main.tsx' && imported('createRoot', 'react-dom/client')) {
    const calls = file.statements
      .filter(ts.isExpressionStatement)
      .map((item) => item.expression)
      .filter(ts.isCallExpression)
      .filter(
        ({ expression }) =>
          ts.isPropertyAccessExpression(expression) &&
          expression.name.text === 'render' &&
          ts.isCallExpression(expression.expression) &&
          expression.expression.expression.getText(file) === 'createRoot',
      )
    const call = calls[0]
    const child = call?.arguments[0]
    if (
      calls.length !== 1 ||
      call?.arguments.length !== 1 ||
      !child ||
      !(ts.isJsxSelfClosingElement(child) || ts.isJsxElement(child) || ts.isJsxFragment(child))
    )
      return
    return (
      "import { StudioLanguages } from './shared/i18n/StudioPreview'\n" +
      source.slice(0, child.getStart(file)) +
      '<StudioLanguages>' +
      child.getText(file) +
      '</StudioLanguages>' +
      source.slice(child.end)
    )
  }
  if (path === 'vite.config.ts' && imported('defineConfig', 'vite')) {
    const config = file.statements.find(ts.isExportAssignment)?.expression
    if (
      !config ||
      !ts.isCallExpression(config) ||
      config.expression.getText(file) !== 'defineConfig'
    )
      return
    const options = config.arguments[0]
    if (
      !options ||
      !ts.isObjectLiteralExpression(options) ||
      options.properties.some((p) => !ts.isPropertyAssignment(p) || !ts.isIdentifier(p.name))
    )
      return
    const plugins = options.properties
      .filter(ts.isPropertyAssignment)
      .filter((p) => p.name.getText(file) === 'plugins')
    const list = plugins[0]?.initializer
    if (plugins.length !== 1 || !list || !ts.isArrayLiteralExpression(list)) return
    const offset = list.getStart(file) + 1
    return (
      "import { studioVite } from 'dev-i18n-studio/vite'\n" +
      source.slice(0, offset) +
      'studioVite()' +
      (list.elements.length ? ', ' : '') +
      source.slice(offset)
    )
  }
}

export function validReactUndo({ path, from, to, encoding }: Change) {
  return (
    (path === 'vite.config.ts' || path === 'src/main.tsx') &&
    !encoding &&
    typeof from === 'string' &&
    typeof to === 'string' &&
    editReactFile(path, to) === from
  )
}
