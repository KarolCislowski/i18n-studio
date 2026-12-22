import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, openSync, closeSync, readSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { parseMediaManifest } from '../../src/features/media'
import { record } from '../../src/shared/metadata'
import { commit, matches, projectFile } from '../setup/fileChanges'
import type { Reviews } from '../refactoring/reviews'
import { upload } from './upload'

function parse(text: string) {
  try {
    return parseMediaManifest(text)
  } catch (error) {
    throw new CatalogError(error instanceof Error ? error.message : 'Invalid media manifest.')
  }
}

function existing(root: string, path: string) {
  try {
    const file = projectFile(root, path)
    const info = lstatSync(file)
    if (info.isFile() && info.nlink === 1) return file
  } catch {
    /* Report a project-relative path only. */
  }
  throw new CatalogError('Expected a regular project file at ' + path + '.')
}

function fingerprint(root: string, source: string) {
  if (!source.startsWith('/')) return
  const path = decodeURIComponent(source.split(/[?#]/, 1)[0] ?? '')
  if (path.includes(':') || path.split('/').some((segment) => segment.startsWith('.')))
    throw new CatalogError('Invalid public path.')
  const file = existing(root, 'public' + path)
  const hash = createHash('sha256')
  const bytes = Buffer.alloc(65536)
  const fd = openSync(file, 'r')
  try {
    for (let count = readSync(fd, bytes); count; count = readSync(fd, bytes))
      hash.update(bytes.subarray(0, count))
    return hash.digest('hex')
  } finally {
    closeSync(fd)
  }
}

export function mediaStorage(root: string, directory: string, locales: string[], reviews: Reviews) {
  const path = relative(root, directory)
    .split(sep)
    .concat('media', 'manifest.json')
    .filter(Boolean)
    .join('/')
  let pending: { token: string; save: () => void } | undefined
  function preview(input: unknown) {
    if (!record(input) || typeof input.key !== 'string' || typeof input.type !== 'string')
      throw new CatalogError('Enter a media key and type.')
    const { key, type, locale } = input
    if (
      locale !== undefined &&
      (typeof locale !== 'string' || !locales.includes(locale) || !/^\w[\w-]*$/.test(locale))
    )
      throw new CatalogError('Choose a configured language.')
    let from: string
    try {
      from = readFileSync(existing(root, path), 'utf8')
    } catch {
      throw new CatalogError(
        'Media manifest unavailable. Run dev-i18n-studio media init in your app or check the existing file.',
      )
    }
    const manifest = parse(from)
    const previous = Object.hasOwn(manifest, key) ? manifest[key] : undefined
    if (
      previous &&
      (previous.type !== type || (previous.shared !== undefined) !== (locale === undefined))
    )
      throw new CatalogError('Keep the existing media type and language mode or choose a new key.')
    const file =
      'data' in input || 'name' in input
        ? upload(input.name, input.data, type, locale ?? 'shared')
        : undefined
    if (file && ('source' in input || !matches(root, file)))
      throw new CatalogError('Upload destination unavailable. Choose a different file name.')
    const source = file ? file.path.slice('public'.length) : input.source
    if (typeof source !== 'string') throw new CatalogError('Enter a media source.')
    const entry =
      locale === undefined
        ? { type, shared: source }
        : { type, variants: { ...previous?.variants, [locale]: source } }
    const to = JSON.stringify({ ...manifest, [key]: entry }, null, 2) + '\n'
    parse(to)
    const before = locale === undefined ? previous?.shared : previous?.variants?.[locale]
    if (source === before && !file) throw new CatalogError('This source is already set.')
    const digest = file ? undefined : fingerprint(root, source)
    const changes = [...(file ? [file] : []), { path, from, to }]
    const token = randomUUID()
    const batch = reviews.stage(token, 'Media · ' + key, changes)
    pending = {
      token,
      save() {
        if (!file && digest !== fingerprint(root, source))
          throw new CatalogError('Source file changed. Review again.')
        batch.apply(() => commit(root, changes))
      },
    }
    return { token, source, before }
  }
  function apply(token: unknown) {
    if (!pending || token !== pending.token)
      throw new CatalogError('Media review expired. Preview again.')
    pending.save()
    pending = undefined
    return { changed: true }
  }
  return { preview, apply }
}
