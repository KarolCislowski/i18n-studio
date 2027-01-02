import { nativeUsage, type NativeSite } from './nativeUsage'
import type { NativeSettings } from './i18nextReferences'
import { createHash } from 'node:crypto'
import type { ScannedUse } from './report'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { CatalogError } from '@i18n-studio/adapter-json'
import { projectFile } from '../setup/fileChanges'
import { intlRuntime, type CallSite } from './references'

type Edit = { start: number; end: number; text: string }
function removeNamespace(factory: ts.CallExpression): Edit {
  const arg = factory.arguments[0]!
  if (ts.isStringLiteralLike(arg))
    return { start: arg.getStart(), end: factory.arguments.end, text: '' }
  if (ts.isObjectLiteralExpression(arg)) {
    const props = arg.properties
    const index = props.findIndex(
      (prop) =>
        ts.isPropertyAssignment(prop) &&
        (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) &&
        prop.name.text === 'namespace',
    )
    const prop = props[index]
    if (prop && !props.some((p) => ts.isSpreadAssignment(p) || ts.isComputedPropertyName(p.name))) {
      const next = props[index + 1]
      const previous = props[index - 1]
      return {
        start: previous && !next ? previous.end : prop.getStart(),
        end: next ? next.getStart() : props.end,
        text: '',
      }
    }
  }
  throw new CatalogError('Cannot safely change this translator namespace. Edit it manually.')
}

export function sourceEdit(
  root: string,
  path: string,
  key: string,
  target: string,
  expected: ScannedUse[],
  native?: NativeSettings,
) {
  const from = readFileSync(projectFile(root, path), 'utf8')
  if (createHash('sha256').update(from).digest('hex') !== expected[0]?.fileRevision)
    throw new CatalogError('Source changed. Scan again.')
  const positions = new Set(expected.map((use) => use.line + ':' + use.column))
  const sites: (CallSite | NativeSite)[] = []
  const references = native ? nativeUsage(native) : intlRuntime.references
  const before = references(path, from, (site) => sites.push(site))
  const selected = sites.filter(
    ({ key: name, reference }) =>
      name === key && positions.has(reference.line + ':' + reference.column),
  )
  const chosen = new Set(selected.map((site) => site.reference))
  if (selected.length !== expected.length) throw new CatalogError('Source changed. Scan again.')
  const edits: Edit[] = []
  if (native) {
    for (const site of selected) {
      if (!('qualifier' in site) || !target.startsWith(site.base))
        throw new CatalogError('Keep the original i18next namespace and key prefix.')
      const { arg } = site
      const quote = from[arg.getStart()]!
      const local = site.qualifier + target.slice(site.base.length)
      edits.push({ start: arg.getStart(), end: arg.end, text: quote + local + quote })
    }
  } else
    intlEdits(
      sites.filter((site): site is CallSite => 'factory' in site),
      chosen,
      key,
      target,
      edits,
    )
  let to = from
  for (const { start, end, text } of edits.sort((a, b) => b.start - a.start))
    to = to.slice(0, start) + text + to.slice(end)
  const after = references(path, to)
  if (
    Buffer.byteLength(to) > 256 * 1024 ||
    before.length !== after.length ||
    before.some((old, i) => {
      const next = after[i]!
      return 'prefix' in old
        ? !('prefix' in next) || old.prefix !== next.prefix
        : !('key' in next) || next.key !== (chosen.has(old) ? target : old.key)
    })
  )
    throw new CatalogError(
      'Cannot preserve all references in ' + path + '. Review this file manually.',
    )
  const file = selected[0]!.arg.getSourceFile()
  const replacements = edits.reverse().map(({ start, end, text }) => ({
    path,
    line: file.getLineAndCharacterOfPosition(start).line + 1,
    before: from.slice(start, end),
    after: text,
  }))
  return { change: { path, from, to }, replacements }
}

function intlEdits(
  sites: CallSite[],
  chosen: Set<CallSite['reference']>,
  key: string,
  target: string,
  edits: Edit[],
) {
  const selected = sites.filter((site) => chosen.has(site.reference))
  const broaden = new Set(
    selected.filter((site) => !target.startsWith(site.base)).map((site) => site.factory),
  )
  for (const site of selected) {
    const options = site.factory.arguments[0]
    if (
      options &&
      ts.isObjectLiteralExpression(options) &&
      target.split('.')[0] !== key.split('.')[0] &&
      options.properties.some(
        (prop) =>
          ts.isPropertyAssignment(prop) &&
          prop.name.getText().replace(/['"]/g, '') === 'messages' &&
          !ts.isIdentifier(prop.initializer),
      )
    ) {
      throw new CatalogError('Check the translator’s custom messages before changing namespaces.')
    }
  }
  edits.push(...[...broaden].map(removeNamespace))
  for (const site of sites) {
    if (!chosen.has(site.reference) && !broaden.has(site.factory)) continue
    const full = chosen.has(site.reference) ? target : site.key
    const local = broaden.has(site.factory) ? full : full.slice(site.base.length)
    const { arg } = site
    const literal = JSON.stringify(local)
    const text =
      arg.getText()[0] === "'" ? "'" + literal.slice(1, -1).replaceAll("'", "\\'") + "'" : literal
    edits.push({ start: arg.getStart(), end: arg.end, text })
  }
}
