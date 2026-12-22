import type { Asset } from './inventory'
import { randomUUID } from 'node:crypto'
import { CatalogError } from '@i18n-studio/adapter-json'
import { record } from '../../src/shared/metadata'
import { mediaFiles, parseMediaManifest } from '../../src/features/media'
import { commit, verifyDestinations } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'
import type { Reviews } from '../refactoring/reviews'
import { formatted, read, selections } from './selection'
import { fingerprint, revision } from './storage'

function invalid(): never {
  throw new CatalogError('Check the media key and source. Reopen Link media if files changed.')
}
export function mediaMigration(
  root: string,
  folder: string,
  locales: readonly string[],
  reviews: Reviews,
) {
  const manifestPath = folder + '/manifest.json'
  const notesPath = folder + '/selections.json'
  let pending: { token: string; save: () => void } | undefined
  let current: Awaited<ReturnType<typeof prepare>> | undefined
  async function prepare(input: unknown) {
    if (!record(input)) invalid()
    const { inventory } = await import('./inventory')
    const { rewrite } = await import('./rewrite')
    const before = read(root, manifestPath)
    if (before === undefined)
      throw new CatalogError(
        'Run dev-i18n-studio media init or use Discover media in Settings first.',
      )
    const manifest = parseMediaManifest(before)
    const notes = read(root, notesPath)
    const selected = selections(notes)
    const result = await inventory(root)
    function locationId(use: Asset['uses'][number]) {
      return JSON.stringify([
        use.path,
        use.offset,
        use.revision,
        use.line,
        use.component,
        use.attribute,
      ])
    }
    const selectionsByPath = new Map<string, string | undefined>()
    for (const [key, uses] of Object.entries(selected)) {
      for (const use of uses) {
        const id = locationId(use)
        selectionsByPath.set(id, selectionsByPath.has(id) ? undefined : key)
      }
    }
    const rows = result.items.flatMap(({ source, type, uses }) => {
      if (
        !['image', 'video', 'audio'].includes(type) ||
        (input.source !== undefined && (source !== input.source || type !== input.type))
      )
        return []
      return uses.flatMap((use) => {
        if (use.manualOnly || (input.source !== undefined && use.attribute !== 'src')) return []
        const candidate = selectionsByPath.get(locationId(use))
        const entry = candidate ? manifest[candidate] : undefined
        const key =
          entry?.type === type &&
          (entry.shared === source || Object.values(entry.variants ?? {}).includes(source))
            ? candidate
            : undefined
        if (input.source === undefined && !key) return []
        return [{ ...use, key, source, type }]
      })
    })
    return { id: randomUUID(), rows, result, manifest, notes, before, rewrite }
  }
  async function scan(input: unknown) {
    pending = undefined
    current = undefined
    current = await prepare(input)
    const { id, rows, manifest } = current
    return { id, rows, manifest }
  }
  function review(input: unknown) {
    pending = undefined
    if (
      !current ||
      !record(input) ||
      input.id !== current.id ||
      typeof input.index !== 'number' ||
      typeof input.key !== 'string'
    )
      invalid()
    const { result, rows, before, notes, manifest, rewrite } = current
    const { key, mode, locale } = input
    const row = rows[input.index]
    if (!row || !key || key.length > 180) invalid()
    const { path, source, type } = row
    const from = read(root, path)
    if (!from || revision(from) !== row.revision) invalid()
    const files: Change[] = []
    if (mode === 'reuse') {
      if (manifest[key]?.type !== type) invalid()
    } else {
      if (Object.hasOwn(manifest, key) || (mode !== 'shared' && mode !== 'localized')) invalid()
      if (mode === 'localized' && (typeof locale !== 'string' || !locales.includes(locale)))
        invalid()
      const entry =
        mode === 'shared'
          ? { type, shared: source }
          : { type, variants: { [String(locale)]: source } }
      const to = formatted({ ...manifest, [key]: entry })
      try {
        parseMediaManifest(to)
      } catch {
        invalid()
      }
      files.push({ path: manifestPath, from: before, to })
    }
    const { to, move } = rewrite(path, from, row.offset, source, folder, key)
    files.push({ path, from, to })
    const selected = selections(notes)
    if (notes) {
      for (const [name, uses] of Object.entries(selected)) {
        selected[name] = uses.flatMap((use) => {
          if (use.path !== path || use.revision !== row.revision) return [use]
          if (use.offset === row.offset) return []
          return [{ ...use, ...move(use.offset), revision: revision(to) }]
        })
        if (!selected[name]?.length) delete selected[name]
      }
      const updated = formatted(selected)
      if (updated !== notes) files.push({ path: notesPath, from: notes, to: updated })
    }
    const digest = fingerprint(root, source)
    const helpers = mediaFiles()
    const fallbacks = read(root, folder + '/fallbacks.json')
    function verify() {
      result.verify()
      if (
        read(root, path) !== from ||
        read(root, manifestPath) !== before ||
        read(root, notesPath) !== notes ||
        fingerprint(root, source) !== digest
      )
        invalid()
      for (const name of ['client.ts', 'server.ts', 'resolveMedia.ts'] as const) {
        if (read(root, folder + '/' + name) !== helpers[name])
          throw new CatalogError('Custom or missing media helpers. Pass the resolved URL manually.')
      }
      if (!fallbacks || read(root, folder + '/fallbacks.json') !== fallbacks) invalid()
    }
    if (Buffer.byteLength(JSON.stringify(files)) > 1024 * 1024)
      throw new CatalogError('Media change too large for review.')
    verify()
    verifyDestinations(root, files)
    const token = randomUUID()
    const batch = reviews.stage(token, 'Link media · ' + key, files)
    pending = {
      token,
      save() {
        verify()
        batch.apply(() => commit(root, files))
      },
    }
    return { token }
  }
  function apply(token: unknown) {
    if (!pending || token !== pending.token) invalid()
    pending.save()
    pending = undefined
    current = undefined
    return { changed: true }
  }
  return { scan, review, apply }
}
