import { initializerPaths } from './nativeRuntime'
import { sourceProgram } from '../../../../packages/cli/src/sourceProgram'
import { createRequire } from 'node:module'
import type { Change } from './recovery'

export function editReactFile(
  path: string,
  source: string,
  native?: { defaultNS: string; initializer?: string },
) {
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
    let start = child.getStart(file)
    let end = child.end
    if (native?.initializer) {
      const module = './' + native.initializer.slice(4).replace(/\.[jt]sx?$/, '')
      const binding = file.statements.find(
        (statement) =>
          ts.isImportDeclaration(statement) &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          [module, module.replace(/\/index$/, '')].includes(statement.moduleSpecifier.text) &&
          !statement.importClause?.isTypeOnly,
      )
      if (!binding || !ts.isImportDeclaration(binding)) return
      if (source.includes('I18nextProvider')) {
        let provider = child
        if (
          ts.isJsxElement(child) &&
          ['StrictMode', 'React.StrictMode'].includes(child.openingElement.tagName.getText(file))
        ) {
          const content = child.children.filter((node) => !ts.isJsxText(node) || node.text.trim())
          if (content.length !== 1 || !content[0] || !ts.isJsxElement(content[0])) return
          provider = content[0]
        }
        if (
          !imported('I18nextProvider', 'react-i18next') ||
          !ts.isJsxElement(provider) ||
          provider.openingElement.tagName.getText(file) !== 'I18nextProvider'
        )
          return
        const props = provider.openingElement.attributes.properties
        const prop = props[0]
        if (
          props.length !== 1 ||
          !prop ||
          !ts.isJsxAttribute(prop) ||
          prop.name.getText(file) !== 'i18n' ||
          !prop.initializer ||
          !ts.isJsxExpression(prop.initializer) ||
          !prop.initializer.expression ||
          prop.initializer.expression.getText(file) !== binding.importClause?.name?.text
        )
          return
        start = provider.openingElement.end
        end = provider.closingElement.getStart(file)
      }
    } else if (
      native &&
      file.statements.some(
        (statement) =>
          ts.isImportDeclaration(statement) &&
          ts.isStringLiteral(statement.moduleSpecifier) &&
          /i18n|i18next/i.test(statement.moduleSpecifier.text),
      )
    )
      return
    return (
      "import { StudioLanguages } from './shared/i18n/StudioPreview'\n" +
      source.slice(0, start) +
      '<StudioLanguages>' +
      source.slice(start, end) +
      '</StudioLanguages>' +
      source.slice(end)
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
      (native
        ? 'studioVite({ i18next: { defaultNS: ' + JSON.stringify(native.defaultNS) + ' } })'
        : 'studioVite()') +
      (list.elements.length ? ', ' : '') +
      source.slice(offset)
    )
  }
}

export function validReactUndo({ path, from, to, encoding }: Change) {
  if (
    (path !== 'vite.config.ts' && path !== 'src/main.tsx') ||
    encoding ||
    typeof from !== 'string' ||
    typeof to !== 'string'
  )
    return false
  if (editReactFile(path, to) === from) return true
  if (path === 'vite.config.ts') {
    const defaultNS = from.match(/studioVite\(\{ i18next: \{ defaultNS: "([A-Za-z][\w-]*)"/)?.[1]
    return !!defaultNS && editReactFile(path, to, { defaultNS }) === from
  }
  return initializerPaths.some(
    (initializer) => editReactFile(path, to, { initializer, defaultNS: 'translation' }) === from,
  )
}
