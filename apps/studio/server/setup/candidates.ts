import {
  nativeTranslators,
  type NativeSettings,
} from '../../../../packages/cli/src/i18nextReferences'
import type { EditRuntime } from '../integrations/editRuntime'
import type { Binding } from '../../../../packages/cli/src/location'
import { uiLabels } from '../../../../packages/cli/src/uiLabels'
import { copyContext } from './copyContext'
import { hasIntlImport, translatorInsertion } from '../firstTranslator'
import { occurrenceIds } from '../../../../packages/cli/src/occurrence'
import { visitLabels, localTranslators } from '../../../../packages/cli/src/jsx'
import ts from 'typescript'
import { translatedAttributes } from '../../../../packages/cli/src/attributes'
import { skipsStaticText } from '../../../../packages/cli/src/staticText'

type Kind =
  'JSX' | 'Attribute' | 'Rich text' | 'Interpolation' | 'Plural' | 'Notification' | 'Validation'
export type Candidate = {
  occurrence: string
  kind: Kind
  text: string
  line: number
  column: number
  offset: number
  binding?: Binding
  plain: boolean
  namespaces: string[]
  translatorScopes?: string[]
  role?: string
  component?: string | undefined
  tag?: string | undefined
  canIntroduce?: boolean
}

function visible(text: string) {
  return (
    /\p{L}/u.test(text) &&
    !/^(?:[\w.+-]+@\S+|(?:[a-z]+:|[/.#])\S*|\S+\.\w{2,}|[A-Z]{3}\s*[\d.,\s]+|[\d.,\s]+\s*[A-Z]{3}|[A-Z_\d-]+\d[\w-]*)$/i.test(
      text,
    ) &&
    !/^[\w.-]*[_][\w.-]*$/.test(text)
  )
}

function literal(node: ts.Node | undefined) {
  return node && ts.isStringLiteralLike(node) ? node.text : undefined
}

function callCopy(node: ts.CallExpression) {
  const name = node.expression.getText()
  if (/^(?:toast|notify|alert|toast\.(?:success|error|info|warning))$/.test(name))
    return { kind: 'Notification', arg: node.arguments[0] } as const
  if (/^z\.\w+\(\)(?:\.\w+\([^()]*\))*\.(min|max|length|email|nonempty|regex)$/.test(name))
    return { kind: 'Validation', arg: node.arguments.at(-1) } as const
}

function template(node: ts.Expression | undefined) {
  if (!node || !ts.isTemplateExpression(node)) return
  const text = node.head.text + node.templateSpans.map((span) => '{…}' + span.literal.text).join('')
  return { text, count: node.templateSpans.some((span) => isCount(span.expression)) }
}
function isCount(node: ts.Expression | undefined) {
  return /(?:count|quantity|total|length)$/i.test(node?.getText() ?? '')
}

function content(children: readonly ts.JsxChild[]): string {
  return children
    .map((child) => {
      if (ts.isJsxText(child)) return child.text
      if (ts.isJsxExpression(child))
        return child.expression
          ? (literal(child.expression) ?? template(child.expression)?.text ?? '{…}')
          : ''
      if (ts.isJsxElement(child) && skipsStaticText(child.openingElement)) return ''
      return ts.isJsxElement(child) || ts.isJsxFragment(child) ? content(child.children) : '{…}'
    })
    .join('')
}

export function candidates(
  path: string,
  source: string,
  runtime: EditRuntime | null = 'next-intl',
  native?: NativeSettings,
) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  if (
    (file as ts.SourceFile & { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics
      ?.length
  )
    throw Error('Invalid source')
  const controls = uiLabels(file, 'review')
  const identify = occurrenceIds(path)
  const result: Candidate[] = []
  function add(kind: Kind, node: ts.Node, value: string, plain = false, identity = node) {
    const text = value.trim().replace(/\s+/gu, ' ')
    if (!visible(text)) return
    const offset = node.getStart(file)
    const formatted =
      ts.isJsxText(node) &&
      /^[ \t]*\r?\n/.test(value) &&
      /\n[ \t]*$/.test(value) &&
      value.trim() === text
    const exact = (value === text || formatted) && !/[&{}<>]/.test(text)
    const { line, character } = file.getLineAndCharacterOfPosition(offset)
    result.push({
      kind,
      ...(kind === 'JSX' && exact ? copyContext(node) : {}),
      occurrence: identify(identity),
      namespaces: [],
      text,
      line: line + 1,
      column: character + 1,
      offset,
      plain: plain && exact,
    })
  }
  function visit(node: ts.Node, nested = false) {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      if (skipsStaticText(node)) return
      for (const prop of node.attributes.properties) {
        if (!ts.isJsxAttribute(prop) || !translatedAttributes.has(prop.name.getText())) continue
        const init = prop.initializer
        const text = literal(init && ts.isJsxExpression(init) ? init.expression : init)
        if (text) add('Attribute', prop, text)
      }
      return
    }
    if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
      if (ts.isJsxElement(node)) {
        if (skipsStaticText(node.openingElement)) return
        visit(node.openingElement)
      }
      const children = node.children.filter((c) =>
        ts.isJsxText(c) ? c.text.trim() : !ts.isJsxExpression(c) || c.expression,
      )
      const hasText = children.some(
        (c) =>
          ts.isJsxText(c) ||
          (ts.isJsxExpression(c) && (literal(c.expression) || template(c.expression))),
      )
      const first = children[0]
      if (!nested && hasText && first) {
        const rich = children.some((c) => !ts.isJsxExpression(c) && !ts.isJsxText(c))
        const dynamic = children.some((c) => ts.isJsxExpression(c) && !literal(c.expression))
        const count = children.some(
          (c) => ts.isJsxExpression(c) && (isCount(c.expression) || template(c.expression)?.count),
        )
        const kind = rich ? 'Rich text' : count ? 'Plural' : dynamic ? 'Interpolation' : 'JSX'
        const tag = ts.isJsxElement(node) ? node.openingElement.tagName.getText() : ''
        const label = /^[a-z]/.test(tag) || controls.has(tag)
        add(
          kind,
          first,
          content(children),
          label && kind === 'JSX' && node.children.length === 1,
          children.length > 1 ? node : first,
        )
      }
      for (const child of children) visit(child, nested || hasText)
      return
    }
    if (ts.isCallExpression(node)) {
      const match = callCopy(node)
      if (match?.arg) {
        const text = literal(match.arg)
        if (text) add(match.kind, match.arg, text)
      }
    }
    ts.forEachChild(node, (child) => visit(child, nested))
  }
  visit(file)
  if (/\.[jt]sx$/.test(path)) {
    const labels = new Map(
      result
        .filter((item) => item.plain || item.kind === 'Interpolation' || item.kind === 'Plural')
        .map((item) => [item.offset, item]),
    )
    if (labels.size || source.includes('{'))
      visitLabels(
        source,
        (_, jsx, checker, binding, _last, literal) => {
          const child = literal ?? jsx
          let label = labels.get(child.getStart())
          if (!label && binding?.origin) {
            const offset = child.getStart()
            const { line, character } = child.getSourceFile().getLineAndCharacterOfPosition(offset)
            label = {
              kind:
                binding.kind === 'plural'
                  ? 'Plural'
                  : binding.kind === 'plain'
                    ? 'JSX'
                    : 'Interpolation',
              plain: false,
              occurrence: identify(child),
              namespaces: [],
              text: binding.parts.join('{…}'),
              line: line + 1,
              column: character + 1,
              offset,
            }
            result.push(label)
          }
          if (!label || (!label.plain && !binding)) return
          if (binding) {
            label.binding = binding
            label.occurrence = identify(child)
          }
          const scopes = native ? nativeTranslators(child, checker(), native) : []
          if (!scopes) return
          const names = native
            ? scopes.map((scope) => scope.prefix)
            : hasIntlImport(child.getSourceFile())
              ? localTranslators(child, checker()).map((binding) => binding.namespace)
              : []
          if (!names.length) {
            const selected = native ? { namespace: 'translation', settings: native } : runtime
            label.canIntroduce =
              !!selected && !!translatorInsertion(child, source, checker, selected)
            return
          }
          if (names.length > 1) label.translatorScopes = names
          label.namespaces = names.filter(
            (name) =>
              names.filter((prefix) => !prefix || prefix === name || name.startsWith(prefix + '.'))
                .length === 1,
          )
        },
        undefined,
        'scan',
      )
  }
  return result
}
