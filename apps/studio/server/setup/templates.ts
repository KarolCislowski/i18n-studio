import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function template(root: string, path: string, pattern: RegExp) {
  const filename = join(root, path)
  const info = lstatSync(filename, { throwIfNoEntry: false })
  if (!info?.isFile() || info.nlink !== 1 || info.size > 4096) return
  try {
    const source = readFileSync(filename, 'utf8')
    if (pattern.test(source)) return source
  } catch {
    return
  }
}

export function templates(root: string, layout: string | undefined, config: string | undefined) {
  const original = layout?.endsWith('.tsx')
    ? template(
        root,
        layout,
        /^\s*export default (?:async )?function (?:Root)?Layout\s*\(\s*\{\s*children\s*,?\s*\}\s*:\s*\{\s*children\s*:\s*React\.ReactNode\s*;?\s*\}\s*\)\s*\{\s*return\s*(?:\(\s*)?<html(?: lang=(?:"[a-zA-Z-]{2,20}"|'[a-zA-Z-]{2,20}'))?>\s*<body>\s*\{children\}\s*<\/body>\s*<\/html>\s*\)?\s*;?\s*\}\s*$/,
      )
    : undefined
  return {
    layoutSource:
      original &&
      original.includes('(', original.indexOf('return')) ===
        original.includes(')', original.indexOf('</html>'))
        ? original
        : undefined,
    configSource:
      config === 'next.config.ts'
        ? template(root, config, /^\s*export default\s*\{\s*\}\s*;?\s*$/)
        : undefined,
  }
}
