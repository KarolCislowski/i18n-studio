import { createRequire } from 'node:module'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { validBasePath } from '../../src/features/setup-wizard/urlPath'

export function detectBasePath(root: string, configs: string[]) {
  if (configs.length !== 1 || !configs[0]) return
  try {
    const path = join(root, configs[0])
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > 512000) return
    const source = readFileSync(path, 'utf8')
    if (!source.includes('basePath')) return
    const ts = createRequire(import.meta.url)('typescript') as typeof import('typescript')
    const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
    for (const statement of file.statements) {
      if (
        !ts.isExportAssignment(statement) ||
        statement.isExportEquals ||
        !ts.isObjectLiteralExpression(statement.expression)
      )
        continue
      let value: string | undefined
      for (const field of statement.expression.properties) {
        if (!field.name || ts.isComputedPropertyName(field.name)) return
        if (!ts.isIdentifier(field.name) && !ts.isStringLiteral(field.name)) continue
        if (field.name.text !== 'basePath') continue
        if (
          value !== undefined ||
          !ts.isPropertyAssignment(field) ||
          !ts.isStringLiteral(field.initializer)
        )
          return
        value = field.initializer.text
      }
      if (value && validBasePath(value)) return value
    }
  } catch {
    // Dynamic configs and projects without the optional TypeScript peer use manual input.
  }
}
