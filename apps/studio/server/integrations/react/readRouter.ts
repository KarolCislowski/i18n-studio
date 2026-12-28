import ts from 'typescript'
import { localProgram } from '../../../../../packages/cli/src/jsx'
import { validBasePath } from '../../../src/features/setup-wizard/urlPath'
import { reactPage } from '../../../src/features/setup-wizard/viewRoutes'
import { jsxFields, objectFields, routerName, unwrap } from './syntax'

type Routes = { patterns: string[]; issues: string[] }
const dynamic = 'Some routes are dynamic or unsupported. Add their public paths manually.'

export function readRouter(path: string, source: string): Routes[] {
  if (!source.includes('react-router')) return []
  const file = ts.createSourceFile(
    path,
    source,
    ts.ScriptTarget.Latest,
    true,
    path.endsWith('.js') ? ts.ScriptKind.JSX : undefined,
  )
  const program = localProgram(file)
  if (program.getSyntacticDiagnostics(file).length)
    return [{ patterns: [], issues: ['Cannot parse router source. Review views manually.'] }]
  const checker = program.getTypeChecker()
  const patterns = new Set<string>()
  const issues = new Set<string>()
  let detected = false
  let budget = 3000
  function skip() {
    issues.add(dynamic)
  }
  function basename(fields: ReturnType<typeof jsxFields>) {
    if (fields) {
      const raw = fields.get('basename')
      if (raw === undefined) return ''
      const value = raw === true ? undefined : unwrap(raw, checker)
      if (value && ts.isStringLiteralLike(value)) {
        const base = value.text.replace(/\/$/, '')
        if (validBasePath(base)) return base
      }
    }
    issues.add('Cannot determine the router basename. Add these views manually.')
  }
  function branch(
    base: string,
    fields: ReturnType<typeof jsxFields>,
    parent: string,
    hasChildren: boolean,
  ) {
    if (!fields) return skip()
    const raw = fields.get('path')
    const index = fields.get('index')
    const value = raw === true ? undefined : unwrap(raw, checker)
    if (raw !== undefined && (!value || !ts.isStringLiteralLike(value))) return skip()
    const literal = value && ts.isStringLiteralLike(value) ? value.text : ''
    if (
      index !== undefined &&
      index !== true &&
      unwrap(index, checker)?.kind !== ts.SyntaxKind.TrueKeyword
    )
      return skip()
    if (index && (hasChildren || raw !== undefined)) return skip()
    if (literal.includes('//')) return skip()
    const absolute = literal.startsWith('/')
    const route = (absolute ? literal : parent + '/' + literal).replace(/\/$/, '')
    if (absolute && parent && route !== parent && !route.startsWith(parent + '/')) return skip()
    if (!reactPage(base + route || '/')) return skip()
    if (index || raw !== undefined) patterns.add(base + route || '/')
    return route
  }
  const active = new Set<ts.Node>()
  function objects(
    base: string,
    expression: ts.Expression | undefined,
    parent: string,
    depth: number,
  ) {
    const list = unwrap(expression, checker)
    if (!list || !ts.isArrayLiteralExpression(list) || depth > 32 || active.has(list)) return skip()
    active.add(list)
    for (const entry of list.elements) {
      if (--budget < 0) {
        skip()
        break
      }
      const object = unwrap(entry, checker)
      if (!object || !ts.isObjectLiteralExpression(object)) {
        skip()
        continue
      }
      const fields = objectFields(object, checker)
      const children = fields?.get('children')
      const route = branch(base, fields, parent, !!children)
      if (route !== undefined && children && children !== true)
        objects(base, children, route, depth + 1)
    }
    active.delete(list)
  }
  function jsx(base: string, node: ts.Node, parent: string, depth: number) {
    if (ts.isJsxText(node) || (ts.isJsxExpression(node) && !node.expression)) return
    if (--budget < 0 || depth > 32) return skip()
    if (ts.isJsxFragment(node)) {
      node.children.forEach((child) => jsx(base, child, parent, depth + 1))
      return
    }
    if (!ts.isJsxElement(node) && !ts.isJsxSelfClosingElement(node)) return skip()
    const tag = ts.isJsxElement(node) ? node.openingElement : node
    if (routerName(tag.tagName, checker) !== 'Route') return skip()
    const children = ts.isJsxElement(node)
      ? node.children.filter((child) => !ts.isJsxText(child))
      : []
    const route = branch(base, jsxFields(tag.attributes), parent, children.length > 0)
    if (route !== undefined) children.forEach((child) => jsx(base, child, route, depth + 1))
  }
  function visit(node: ts.Node, mount = '') {
    if (ts.isCallExpression(node)) {
      const name = routerName(node.expression, checker)
      if (name === 'createHashRouter' || name === 'createMemoryRouter') {
        detected = true
        issues.add('Hash and memory routers require manual views.')
        return
      }
      if (name === 'createBrowserRouter' || name === 'useRoutes') {
        detected = true
        const options = unwrap(node.arguments[1], checker)
        const base =
          name === 'useRoutes'
            ? mount
            : !node.arguments[1]
              ? ''
              : basename(
                  options && ts.isObjectLiteralExpression(options)
                    ? objectFields(options, checker)
                    : undefined,
                )
        if (base === undefined) return
        const list = unwrap(node.arguments[0], checker)
        if (
          list &&
          ts.isCallExpression(list) &&
          routerName(list.expression, checker) === 'createRoutesFromElements' &&
          list.arguments[0]
        )
          jsx(base, list.arguments[0], '', 0)
        else objects(base, list, '', 0)
        return
      }
    }
    if (ts.isJsxElement(node)) {
      const tag = node.openingElement
      const name = routerName(tag.tagName, checker)
      if (name === 'HashRouter' || name === 'MemoryRouter') {
        detected = true
        issues.add('Hash and memory routers require manual views.')
        return
      }
      if (name === 'BrowserRouter') {
        detected = true
        const base = basename(jsxFields(tag.attributes))
        if (base !== undefined) {
          const before = patterns.size
          node.children.forEach((child) => visit(child, base))
          if (base && patterns.size === before)
            issues.add('Review the router basename for routes declared in other modules.')
        }
        return
      }
      if (name === 'Routes') {
        detected = true
        node.children.forEach((child) => jsx(mount, child, '', 0))
        return
      }
    }
    ts.forEachChild(node, (child) => visit(child, mount))
  }
  visit(file)
  if (detected && !patterns.size && !issues.size) skip()
  return detected ? [{ patterns: [...patterns], issues: [...issues] }] : []
}
