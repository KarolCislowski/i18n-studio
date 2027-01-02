import { lstatSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import ts from 'typescript'
import { CatalogError } from '@i18n-studio/adapter-json'
import { nativeTranslators, type NativeSettings } from '../../../packages/cli/src/i18nextReferences'
import { sourceQuote, translatorCall } from '../../../packages/cli/src/jsx'
import { hasI18next } from './integrations/i18next'
import { discoverResources } from './setup/i18nextResources'
import { declaredNative } from './setup/nativeRuntime'

export type NativeCreator = { namespace: string; settings: NativeSettings }

export function nativeCreator(
  root: string,
  key: string,
  locales: string[],
  features: Record<string, string>,
): NativeCreator | undefined {
  const path = join(root, 'package.json')
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (!info) return
  if (!info.isFile() || info.size > 1024 * 1024)
    throw new CatalogError('Check the application package.json.')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  const deps = { ...manifest.devDependencies, ...manifest.dependencies }
  if (!hasI18next(Object.keys(deps))) return
  if (
    !declaredNative(manifest.dependencies) ||
    !deps.react ||
    !deps.vite ||
    ['next', 'next-i18next', 'use-intl', 'next-intl'].some((name) => Object.hasOwn(deps, name))
  )
    throw new CatalogError(
      'Cannot determine the translation runtime. Check the translation libraries in the app package.json.',
    )
  const namespace = key.split('.')[0]!
  const inventory = discoverResources(root, 'imports')
  const { options, files } = inventory
  if (
    !key.includes('.') ||
    key.includes(':') ||
    !Object.hasOwn(features, namespace) ||
    !inventory.standard ||
    inventory.uncertain ||
    inventory.warnings.length ||
    (options.keySeparator ?? '.') !== '.' ||
    (options.nsSeparator ?? ':') !== ':' ||
    !locales.every((locale) =>
      files.some(
        (file) =>
          file.namespace === namespace &&
          file.locale === locale &&
          file.source === 'Import' &&
          resolve(root, file.path) === join(features[namespace]!, locale + '.json'),
      ),
    )
  )
    throw new CatalogError(
      'Use a configured i18next namespace and key, for example shop.checkout.back. Check the imported language files and default separators.',
    )
  return { namespace, settings: { options, initialized: true, uncertain: false } }
}

export function nativeCall({ settings }: NativeCreator) {
  return (child: ts.Node, checker: ts.TypeChecker, key: string) => {
    const file = child.getSourceFile()
    const matches = nativeTranslators(child, checker, settings)?.filter(({ prefix }) =>
      key.startsWith(prefix + '.'),
    )
    const match = matches?.length === 1 ? matches[0] : undefined
    if (match)
      return translatorCall(match.name, key.slice(match.prefix.length + 1), sourceQuote(file))
  }
}
