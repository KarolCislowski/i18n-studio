import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, posix } from 'node:path'
import type { TypeNode } from 'typescript'

type Compiler = typeof import('typescript')
export type ProfileFunction = { id: string; name: string; path: string; module: string }

function localeType(ts: Compiler, node: TypeNode | undefined) {
  if (!node) return false
  if (ts.isTypeReferenceNode(node) && node.typeName.getText() === 'Promise')
    node = node.typeArguments?.[0]
  if (!node) return false
  const types = ts.isUnionTypeNode(node) ? node.types : [node]
  return (
    types.some((t) => t.kind === ts.SyntaxKind.StringKeyword) &&
    types.every(
      (t) =>
        t.kind === ts.SyntaxKind.StringKeyword ||
        t.kind === ts.SyntaxKind.UndefinedKeyword ||
        (ts.isLiteralTypeNode(t) && t.literal.kind === ts.SyntaxKind.NullKeyword),
    )
  )
}

function exportedFunctions(ts: Compiler, path: string, source: string) {
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
  const names: { name: string; kind: 'profileLookups' | 'profileWriters' }[] = []
  function candidate(
    name: string,
    fn: import('typescript').FunctionDeclaration | import('typescript').ArrowFunction,
  ) {
    if (
      !fn.parameters.length &&
      localeType(ts, fn.type) &&
      /^(get|read|load|fetch)[A-Za-z0-9_]*(locale|language)$/i.test(name)
    )
      names.push({ name, kind: 'profileLookups' })
    const param = fn.parameters[0]
    const type = fn.type
    if (
      /^(set|save|update)[A-Za-z0-9_]*(locale|language)$/i.test(name) &&
      fn.parameters.length === 1 &&
      param &&
      ts.isIdentifier(param.name) &&
      !param.questionToken &&
      !param.dotDotDotToken &&
      !param.initializer &&
      param.type?.kind === ts.SyntaxKind.StringKeyword &&
      type &&
      ts.isTypeReferenceNode(type) &&
      type.typeName.getText() === 'Promise' &&
      type.typeArguments?.length === 1 &&
      type.typeArguments[0]?.kind === ts.SyntaxKind.BooleanKeyword
    )
      names.push({ name, kind: 'profileWriters' })
  }
  for (const statement of file.statements) {
    if (
      ts.isExpressionStatement(statement) &&
      ts.isStringLiteral(statement.expression) &&
      statement.expression.text === 'use client'
    )
      return []
    if (!ts.isFunctionDeclaration(statement) && !ts.isVariableStatement(statement)) continue
    const modifiers = ts.getModifiers(statement)
    if (
      !modifiers?.some((item) => item.kind === ts.SyntaxKind.ExportKeyword) ||
      modifiers.some((item) => item.kind === ts.SyntaxKind.DefaultKeyword)
    )
      continue
    if (ts.isFunctionDeclaration(statement)) {
      if (statement.name && statement.body && !statement.asteriskToken)
        candidate(statement.name.text, statement)
    } else if (statement.declarationList.flags & ts.NodeFlags.Const) {
      for (const { name, initializer } of statement.declarationList.declarations) {
        if (ts.isIdentifier(name) && initializer && ts.isArrowFunction(initializer))
          candidate(name.text, initializer)
      }
    }
  }
  return names
}

export function profileFunctions(root: string, app: string | undefined) {
  const result: { profileLookups: ProfileFunction[]; profileWriters: ProfileFunction[] } = {
    profileLookups: [],
    profileWriters: [],
  }
  if (!app) return result
  const prefix = app === 'src/app' ? 'src/' : ''
  const base = prefix + 'shared/i18n'
  let remaining = 256
  let compiler: Compiler | undefined
  function visit(dir: string, depth: number) {
    let entries
    try {
      entries = readdirSync(join(root, dir), { withFileTypes: true })
    } catch {
      return
    }
    const names = new Set(entries.map((entry) => entry.name))
    for (const entry of entries) {
      if (remaining <= 0 || result.profileLookups.length + result.profileWriters.length >= 50)
        return
      const path = dir + entry.name
      if (
        entry.isDirectory() &&
        depth < 4 &&
        /^[a-zA-Z0-9_-]+$/.test(entry.name) &&
        entry.name !== 'node_modules' &&
        path !== base
      ) {
        if (depth === 0 && !['auth', 'lib', 'server', 'shared', 'features'].includes(entry.name))
          continue
        remaining--
        visit(path + '/', depth + 1)
      }
      if (
        !entry.isFile() ||
        !/^[\w-]+(?:\.server)?\.ts$/.test(entry.name) ||
        !/auth|session|locale|language|profile|user|server/i.test(path)
      )
        continue
      const stem = entry.name.slice(0, -3)
      if (['', '.js', '.jsx', '.tsx', '.mjs', '.cjs', '.json'].some((ext) => names.has(stem + ext)))
        continue
      remaining--
      try {
        const file = join(root, path)
        const info = lstatSync(file)
        if (!info.isFile() || info.size > 128 * 1024 || info.nlink !== 1) continue
        const source = readFileSync(file, 'utf8')
        if (!/locale|language/i.test(source)) continue
        compiler ??= createRequire(import.meta.url)('typescript') as Compiler
        for (const { name, kind } of exportedFunctions(compiler, path, source)) {
          const id = createHash('sha256')
            .update(JSON.stringify([path, name, source]))
            .digest('hex')
          result[kind].push({ path, name, id, module: posix.relative(base, path.slice(0, -3)) })
          if (result.profileLookups.length + result.profileWriters.length >= 50) return
        }
      } catch {
        // Unreadable modules and projects without the optional TypeScript peer use manual setup.
      }
    }
  }
  visit(prefix, 0)
  return result
}
