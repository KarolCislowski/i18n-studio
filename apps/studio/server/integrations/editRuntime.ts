import { hasI18next } from './i18next'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'

export type EditRuntime = 'next-intl' | 'use-intl'

// Use the application manifest even when a selected component lives in a shared package.
export function editRuntime(root: string): EditRuntime | undefined {
  const path = join(root, 'package.json')
  try {
    const info = lstatSync(path, { throwIfNoEntry: false })
    if (!info) return 'next-intl'
    if (!info.isFile() || info.size > 1024 * 1024) return
    const manifest = JSON.parse(readFileSync(path, 'utf8'))
    const deps = { ...manifest.devDependencies, ...manifest.dependencies }
    if (hasI18next(Object.keys(deps))) return
    if (deps['use-intl']) return deps['next-intl'] ? undefined : 'use-intl'
    if (deps['next-intl']) return 'next-intl'
    // Preserve legacy Next projects without a direct runtime declaration.
    if (!deps.vite) return 'next-intl'
  } catch {
    return
  }
}

export function requireEditRuntime(root: string) {
  const runtime = editRuntime(root)
  if (!runtime)
    throw new CatalogError(
      'Cannot determine the translation runtime. Check the translation libraries in the app package.json.',
    )
  return runtime
}

export function runtimeReview(root: string) {
  let selected: EditRuntime | undefined
  return {
    select() {
      return (selected ??= requireEditRuntime(root))
    },
    verify() {
      if (selected && editRuntime(root) !== selected)
        throw new CatalogError('Translation runtime changed. Review the changes again.')
    },
  }
}
