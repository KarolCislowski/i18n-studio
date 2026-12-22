import ts from 'typescript'
import { lstatSync, readdirSync } from 'node:fs'
import { scanSources } from '../setup/scanSources'
import { scanExclusions } from '../setup/scanExclusions'
import { projectFile } from '../setup/fileChanges'
import { parseMediaManifest, type MediaType } from '../../src/features/media'

function mediaType(source: string): MediaType | undefined {
  const path = source.split(/[?#]/, 1)[0] ?? ''
  if (/\.(png|jpe?g|gif|webp|svg|avif|ico)$/i.test(path)) return 'image'
  if (/\.(mp4|webm|mov|m4v)$/i.test(path)) return 'video'
  if (/\.(mp3|wav|ogg|m4a|flac)$/i.test(path)) return 'audio'
  if (/\.vtt$/i.test(path)) return 'subtitles'
  if (/\.pdf$/i.test(path)) return 'document'
}
type Reference = {
  component: string
  attribute: string
  line: number
  offset: number
  source: string
  type: MediaType | undefined
}
function references(path: string, text: string) {
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const imports = new Map<string, string>()
  for (const node of source.statements) {
    if (
      ts.isImportDeclaration(node) &&
      node.importClause?.name &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      mediaType(node.moduleSpecifier.text)
    )
      imports.set(node.importClause.name.text, node.moduleSpecifier.text)
  }
  const found: Reference[] = []
  function visit(node: ts.Node) {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      const component = node.tagName.getText(source)
      for (const prop of node.attributes.properties) {
        if (!ts.isJsxAttribute(prop) || !prop.initializer) continue
        const attribute = prop.name.getText(source)
        if (!['src', 'poster', 'href'].includes(attribute)) continue
        const expression = ts.isJsxExpression(prop.initializer)
          ? prop.initializer.expression
          : prop.initializer
        const value =
          expression && ts.isStringLiteralLike(expression)
            ? expression.text
            : expression && ts.isIdentifier(expression)
              ? imports.get(expression.text)
              : undefined
        const type =
          mediaType(value ?? '') ??
          (attribute === 'poster' || ['img', 'Image'].includes(component)
            ? 'image'
            : component === 'video'
              ? 'video'
              : component === 'audio'
                ? 'audio'
                : component === 'track'
                  ? 'subtitles'
                  : undefined)
        if (attribute === 'href' && !mediaType(value ?? '')) continue
        const offset = prop.getStart(source)
        found.push({
          component,
          attribute,
          offset,
          line: source.getLineAndCharacterOfPosition(offset).line + 1,
          source: value ?? '',
          type,
        })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}
type Use = Omit<Reference, 'source' | 'type'> & { path: string; revision: string }
export type Asset = { source: string; type: MediaType; uses: Use[] }
export async function inventory(root: string) {
  const { ignored, check } = scanExclusions(root)
  const groups = new Map<string, Asset>()
  const local = new Set<string>()
  const manual: (Use & { source: string })[] = []
  let skipped = 0,
    dynamic = 0
  function add(source: string, type: MediaType, use?: Use) {
    const group = groups.get(source) ?? { source, type, uses: [] }
    if (use) group.uses.push(use)
    groups.set(source, group)
  }
  function walk(dir: string, depth: number) {
    if (ignored.has(dir)) return
    const folder = projectFile(root, dir)
    if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || /[\\:]/.test(entry.name)) continue
      const path = dir + '/' + entry.name
      if (entry.isDirectory() && depth < 15) {
        walk(path, depth + 1)
        continue
      }
      const type = mediaType(entry.name)
      if (!type || !entry.isFile() || lstatSync(projectFile(root, path)).nlink !== 1) continue
      const url = path.slice(6)
      const encoded = url.split('/').map(encodeURIComponent).join('/')
      try {
        parseMediaManifest(JSON.stringify({ item: { type, shared: encoded } }))
      } catch {
        skipped++
        continue
      }
      local.add(url)
      add(encoded, type)
    }
  }
  walk('public', 0)
  const stats = await scanSources(
    root,
    new Map(),
    new AbortController().signal,
    references,
    ({ source, type, ...row }, path, revision) => {
      const use = { ...row, path, revision }
      if (!source) {
        dynamic++
        return true
      }
      if (!type) {
        manual.push({ ...use, source })
        return true
      }
      try {
        const clean = source.split(/[?#]/, 1)[0] ?? ''
        if (source.startsWith('/') && !local.has(decodeURIComponent(clean))) throw Error()
        parseMediaManifest(JSON.stringify({ item: { type, shared: source } }))
        add(source, type, use)
      } catch {
        manual.push({ ...use, source })
      }
      return true
    },
  )
  check()
  return {
    items: [...groups.values()],
    manual,
    dynamic,
    skipped: stats.skipped + skipped,
    scanned: stats.scanned,
    workspacePaths: stats.workspacePaths,
    verify() {
      check()
      stats.checkExclusions()
    },
  }
}
