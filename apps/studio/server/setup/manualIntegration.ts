import { lstatSync, readFileSync } from 'node:fs'
import { projectFile } from './fileChanges'
import { parse, parser, contains } from './sourceEdits'
import type { SourceFile } from 'typescript'

function inspect(root: string, path: string, check: (file: SourceFile) => boolean) {
  try {
    const filename = projectFile(root, path)
    const info = lstatSync(filename)
    if (!info.isFile() || info.nlink !== 1 || info.size > 65536) return false
    return check(parse(readFileSync(filename, 'utf8'), path))
  } catch {
    return false
  }
}

// These are static hints for manual integrations, never authorization to edit the files.
export function manualIntegration(root: string, request: string | undefined) {
  const app = request?.startsWith('src/') ? 'src/app' : 'app'
  const config = ['ts', 'js', 'mjs', 'cjs', 'mts', 'cts'].some((ext) =>
    inspect(root, 'next.config.' + ext, (file) => {
      const ts = parser()
      return (
        contains(file, (n) => ts.isStringLiteral(n) && n.text === 'next-intl/plugin') &&
        contains(
          file,
          (n) =>
            ts.isCallExpression(n) &&
            n.arguments.some((arg) => ts.isStringLiteral(arg) && arg.text === './' + request),
        ) &&
        contains(file, (n) => ts.isCallExpression(n) && n.expression.getText() === 'withNextIntl')
      )
    }),
  )
  const layout = ['tsx', 'jsx', 'js', 'ts'].some((ext) =>
    inspect(root, app + '/layout.' + ext, (file) => {
      const ts = parser()
      return (
        contains(file, (n) => ts.isStringLiteral(n) && n.text === 'next-intl') &&
        contains(
          file,
          (n) => ts.isJsxOpeningElement(n) && n.tagName.getText() === 'NextIntlClientProvider',
        )
      )
    }),
  )
  return { config, layout, request }
}
