import { matchesConfig } from './customConfig'
import { lstatSync, readFileSync } from 'node:fs'
import { validBasePath } from '../../src/features/setup-wizard/urlPath'
import type { FileProposal } from '../../src/features/setup-wizard/integrationPlan'
import { projectFile } from './fileChanges'
import type { Change } from './recovery'
import { proxySource, urlConfig, type PrefixSetup } from './urlTemplates'

function proxyVersions(source: string, prefix: PrefixSetup['prefix']) {
  const pages = /^const pages: string\[\] = (\[.*\])$/m.exec(source)
  const assets = /^const assets = new Set<string>\((\[.*\])\)$/m.exec(source)
  if (!pages || !assets) return
  function paths(text: string): string[] {
    const items: unknown = JSON.parse(text)
    if (
      !Array.isArray(items) ||
      !items.every((item) => typeof item === 'string' && item.startsWith('/'))
    )
      throw Error('Unknown proxy paths')
    return items
  }
  const routes = paths(pages[1]!)
  const files = paths(assets[1]!)
  return {
    before: proxySource(routes, files, { prefix }, 'beta.0'),
    after: proxySource(routes, files, { prefix }),
  }
}

function originalLines(source: string, template: string) {
  return source.includes('\r\n') ? template.replaceAll('\n', '\r\n') : template
}

export function integrationUpgrades(root: string, directory: string, policy: PrefixSetup) {
  const files: FileProposal[] = []
  const manual: string[] = []
  function inspect(
    path: string,
    versions: (source: string) => { before: string; after: string } | undefined,
  ) {
    try {
      const file = projectFile(root, path)
      const info = lstatSync(file)
      if (!info.isFile() || info.nlink !== 1 || info.size > 256 * 1024)
        throw Error('Unsupported file')
      const source = readFileSync(file, 'utf8')
      const pair = versions(source)
      if (pair) {
        const content = originalLines(source, pair.after)
        if (
          source === content ||
          (path === 'next.config.ts' && matchesConfig(source.replaceAll('\r\n', '\n'), pair.after))
        )
          return
        if (source === originalLines(source, pair.before)) {
          files.push({ path, action: 'Update', before: source, content })
          return
        }
      }
    } catch {
      // Leave edited, unreadable and unknown files for manual review.
    }
    manual.push(path)
  }
  if (!policy.livePreview)
    inspect('next.config.ts', () => ({
      before: urlConfig(directory, policy, true),
      after: urlConfig(directory, policy),
    }))
  inspect(directory.startsWith('src/') ? 'src/proxy.ts' : 'proxy.ts', (source) =>
    proxyVersions(source, policy.prefix),
  )
  return { files, manual }
}

export function validUpgradeUndo({ path, from, to }: Change) {
  if (typeof from !== 'string' || typeof to !== 'string') return false
  function exact(original: string, before: string, after: string) {
    return original === originalLines(original, before) && from === originalLines(original, after)
  }
  try {
    if (path === 'next.config.ts') {
      const options = /^export default withNextIntl\((\{.*\})\)$/m.exec(to)
      if (!options) return false
      const basePath = JSON.parse(options[1]!).basePath
      if (basePath !== undefined && (typeof basePath !== 'string' || !validBasePath(basePath)))
        return false
      const settings = basePath ? { basePath } : {}
      return ['shared/i18n', 'src/shared/i18n'].some((dir) =>
        exact(to, urlConfig(dir, settings, true), urlConfig(dir, settings)),
      )
    }
    if (path === 'proxy.ts' || path === 'src/proxy.ts') {
      for (const prefix of ['always', 'as-needed'] as const) {
        const pair = proxyVersions(to, prefix)
        if (pair && exact(to, pair.before, pair.after)) return true
      }
    }
  } catch {
    return false
  }
  return false
}
