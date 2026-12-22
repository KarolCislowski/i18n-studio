import { randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { mediaFiles, parseMediaManifest, type MediaEntry } from '../../src/features/media'
import { record } from '../../src/shared/metadata'
import { commit, projectFile, verifyDestinations } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'
import type { Reviews } from '../refactoring/reviews'
import { existing, fingerprint, revision } from './storage'
import type { inventory, Asset } from './inventory'

function invalid(): never {
  throw new CatalogError('Check selected media, keys and occurrences. Scan again if files changed.')
}
function formatted(value: unknown) {
  return JSON.stringify(value, null, 2) + '\n'
}
function read(root: string, path: string) {
  if (!lstatSync(projectFile(root, path), { throwIfNoEntry: false })) return
  return readFileSync(existing(root, path), 'utf8')
}
function selections(text: string | undefined) {
  if (text === undefined) return {}
  try {
    const data: unknown = JSON.parse(text)
    if (
      record(data) &&
      Object.values(data).every(
        (uses) =>
          Array.isArray(uses) &&
          uses.length > 0 &&
          uses.every(
            (use) =>
              record(use) &&
              typeof use.path === 'string' &&
              typeof use.component === 'string' &&
              typeof use.attribute === 'string' &&
              Number.isSafeInteger(use.line) &&
              Number.isSafeInteger(use.offset) &&
              typeof use.revision === 'string' &&
              /^[a-f0-9]{64}$/.test(use.revision),
          ),
      ) &&
      formatted(data) === text
    )
      return data
  } catch {
    /* Keep custom files untouched. */
  }
  throw new CatalogError('Review the existing media/selections.json before importing.')
}
type Scan = Awaited<ReturnType<typeof inventory>>
export function mediaDiscovery(
  root: string,
  directory: string,
  locales: readonly string[],
  links: Readonly<Record<string, string>>,
  reviews: Reviews,
) {
  const folder = [relative(root, directory).split(sep).join('/'), 'media'].filter(Boolean).join('/')
  const manifestPath = folder + '/manifest.json'
  const selectionPath = folder + '/selections.json'
  let current:
    { id: string; result: Scan; before: string | undefined; notes: string | undefined } | undefined
  let pending: { token: string; save: () => void } | undefined
  async function scan() {
    pending = undefined
    current = undefined
    const { inventory } = await import('./inventory')
    const { verify, ...data } = await inventory(root)
    const before = read(root, manifestPath)
    const notes = read(root, selectionPath)
    let manifest
    try {
      manifest = parseMediaManifest(before ?? '{}')
    } catch {
      throw new CatalogError('Check media/manifest.json for invalid entries and duplicate keys.')
    }
    const used = new Set(
      Object.values(manifest).flatMap((entry) =>
        entry.shared !== undefined ? [entry.shared] : Object.values(entry.variants),
      ),
    )
    const items = data.items.filter((item) => !used.has(item.source))
    const id = randomUUID()
    current = { id, result: { ...data, items, verify }, before, notes }
    return {
      ...data,
      items,
      id,
      locales,
      initialize: before === undefined,
      registered: data.items.length - items.length,
      keys: Object.keys(manifest),
    }
  }
  function review(input: unknown) {
    pending = undefined
    if (
      !current ||
      !record(input) ||
      input.id !== current.id ||
      !Array.isArray(input.items) ||
      input.items.length > 100
    )
      invalid()
    const { result, before, notes } = current
    if (!input.items.length && before !== undefined) invalid()
    const manifest: Record<string, MediaEntry> = { ...parseMediaManifest(before ?? '{}') }
    const selected: Record<string, unknown> = { ...selections(notes) }
    const files: Change[] = []
    const assets = new Map(result.items.map((item) => [item.source, item]))
    const revisions = new Map<string, string>()
    const checks: (() => boolean)[] = []
    const changes: string[] = []
    const init = before === undefined
    function verify() {
      try {
        result.verify()
      } catch {
        throw new CatalogError('Scan scope changed. Scan again.')
      }
      if (init) {
        const dir = projectFile(root, folder)
        const stat = lstatSync(dir, { throwIfNoEntry: false })
        if (stat && (!stat.isDirectory() || readdirSync(dir).length))
          throw new CatalogError('Preserve the existing media directory. Review its files first.')
      }
      for (const [path, digest] of revisions)
        if (revision(read(root, path) ?? '') !== digest)
          throw new CatalogError('Component changed. Scan again.')
      if (!checks.every((check) => check()))
        throw new CatalogError('Media or component changed. Scan again.')
    }
    for (const choice of input.items) {
      if (
        !record(choice) ||
        typeof choice.source !== 'string' ||
        typeof choice.key !== 'string' ||
        !Array.isArray(choice.uses)
      )
        invalid()
      const { source, key, locale } = choice
      const asset = assets.get(source)
      if (
        !asset ||
        Object.hasOwn(manifest, key) ||
        Object.hasOwn(selected, key) ||
        key.length > 180 ||
        !key ||
        key === '__proto__'
      )
        invalid()
      if (locale !== undefined && (typeof locale !== 'string' || !locales.includes(locale)))
        invalid()
      assets.delete(source)
      const uses: Asset['uses'] = []
      for (const index of choice.uses) {
        if (typeof index !== 'number' || !Number.isInteger(index)) invalid()
        const use = asset.uses[index]
        if (!use || uses.includes(use)) invalid()
        uses.push(use)
        revisions.set(use.path, use.revision)
      }
      if (asset.uses.length && !uses.length) invalid()
      if (uses.length) selected[key] = uses
      const digest = fingerprint(root, source)
      if (digest) checks.push(() => fingerprint(root, source) === digest)
      manifest[key] =
        locale === undefined
          ? { type: asset.type, shared: source }
          : { type: asset.type, variants: { [locale]: source } }
      changes.push(key)
    }
    const to = formatted(manifest)
    try {
      parseMediaManifest(to)
    } catch {
      invalid()
    }
    if (init) {
      for (const [name, content] of Object.entries(mediaFiles(links))) {
        if (name !== 'manifest.json')
          files.push({ path: folder + '/' + name, from: undefined, to: content })
      }
    }
    files.push({ path: manifestPath, from: before, to })
    if (Object.keys(selected).length && formatted(selected) !== notes)
      files.push({ path: selectionPath, from: notes, to: formatted(selected) })
    if (Buffer.byteLength(JSON.stringify(files)) > 1024 * 1024)
      throw new CatalogError('Review too large. Select fewer media sources.')
    verify()
    verifyDestinations(root, files)
    const token = randomUUID()
    const batch = reviews.stage(token, 'Discover media · ' + changes.length, files)
    pending = {
      token,
      save() {
        verify()
        batch.apply(() => commit(root, files))
      },
    }
    return { token, paths: files.map((file) => file.path), count: changes.length }
  }
  function apply(token: unknown) {
    if (!pending || pending.token !== token) invalid()
    pending.save()
    current = undefined
    pending = undefined
    return { changed: true }
  }
  function handle(input: unknown) {
    if (!record(input)) invalid()
    if (input.action === 'scan') return scan()
    if (input.action === 'review') return review(input)
    if (input.action === 'apply') return apply(input.token)
    invalid()
  }
  return { scan, review, apply, handle }
}
