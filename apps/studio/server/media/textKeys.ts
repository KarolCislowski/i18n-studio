import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { parseMediaManifest } from '../../src/features/media'
import { read } from './selection'

export function mediaTextKeys(root: string, directory: string) {
  const path = [relative(root, directory).split(sep).join('/'), 'media/manifest.json']
    .filter(Boolean)
    .join('/')
  try {
    const text = read(root, path)
    const keys = new Set<string>()
    if (text !== undefined)
      for (const { accessibility } of Object.values(parseMediaManifest(text))) {
        if (accessibility?.altKey) keys.add(accessibility.altKey)
        if (accessibility?.labelKey) keys.add(accessibility.labelKey)
      }
    return keys
  } catch {
    throw new CatalogError('Check media/manifest.json before scanning translation references.')
  }
}
