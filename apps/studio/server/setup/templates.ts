import { customFile } from './customFiles'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

function template(root: string, path: string, matches: (source: string) => boolean) {
  const filename = join(root, path)
  const info = lstatSync(filename, { throwIfNoEntry: false })
  if (!info?.isFile() || info.nlink !== 1 || info.size > 4096) return
  try {
    const source = readFileSync(filename, 'utf8')
    if (matches(source)) return source
  } catch {
    return
  }
}

export function isSimpleLayout(source: string) {
  return (
    source.length <= 4096 &&
    /^\s*export default (?:async )?function (?:Root)?Layout\s*\(\s*\{\s*children\s*,?\s*\}\s*:\s*\{\s*children\s*:\s*React\.ReactNode\s*;?\s*\}\s*\)\s*\{\s*return\s*(?:\(\s*)?<html(?: lang=(?:"[a-zA-Z-]{2,20}"|'[a-zA-Z-]{2,20}'))?>\s*<body>\s*\{children\}\s*<\/body>\s*<\/html>\s*\)?\s*;?\s*\}\s*$/.test(
      source,
    ) &&
    source.includes('(', source.indexOf('return')) ===
      source.includes(')', source.indexOf('</html>'))
  )
}
export function isEmptyConfig(source: string) {
  return source.length <= 4096 && /^\s*export default\s*\{\s*\}\s*;?\s*$/.test(source)
}
export function templates(root: string, layout: string | undefined, config: string | undefined) {
  const layoutSource = layout?.endsWith('.tsx') ? template(root, layout, isSimpleLayout) : undefined
  const configSource =
    config === 'next.config.ts' ? template(root, config, isEmptyConfig) : undefined
  return {
    layoutSource,
    configSource,
    customLayout: !layoutSource && layout?.endsWith('.tsx') ? customFile(root, layout) : undefined,
    customConfig:
      !configSource && config === 'next.config.ts' ? customFile(root, config) : undefined,
  }
}
