import { requireEditRuntime } from '../integrations/editRuntime'
import { helperCheck } from './upgrade'
import { exclusions, updateExclusions } from './exclusions'
import type { Replacement, batchChanges } from './batch'
import { mediaMigration } from './migration'
import { formatted, read, selections } from './selection'
import { randomUUID } from 'node:crypto'
import { lstatSync, readdirSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import {
  mediaFiles,
  mediaUrls,
  parseMediaManifest,
  type MediaEntry,
} from '../../src/features/media'
import { record } from '../../src/shared/metadata'
import { commit, projectFile, verifyDestinations } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'
import type { Reviews } from '../refactoring/reviews'
import { fingerprint, revision, rasterThumbnail } from './storage'
import type { inventory, Asset } from './inventory'

function invalid(): never {
  throw new CatalogError('Check selected media, keys and occurrences. Scan again if files changed.')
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
  const excludedPath = folder + '/exclusions.json'
  const selectionPath = folder + '/selections.json'
  const migration = mediaMigration(root, folder, locales, reviews)
  let current:
    | {
        batch: typeof batchChanges
        hidden: string | undefined
        id: string
        result: Scan
        before: string | undefined
        notes: string | undefined
      }
    | undefined
  let pending: { token: string; save: () => void } | undefined
  async function scan() {
    pending = undefined
    current = undefined
    const { batchChanges } = await import('./batch')
    const hidden = read(root, excludedPath)
    const excluded = exclusions(hidden)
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
    const used = new Set(Object.values(manifest).flatMap((entry) => mediaUrls(entry)))
    const items = data.items.filter(
      (item) => !used.has(item.source) && !excluded.includes(item.source),
    )
    const id = randomUUID()
    current = { batch: batchChanges, hidden, id, result: { ...data, items, verify }, before, notes }
    return {
      ...data,
      items,
      id,
      locales,
      initialize: before === undefined,
      excluded,
      registered: data.items.filter((item) => used.has(item.source)).length,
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
    const { result, before, notes, hidden, batch: rewriteBatch } = current
    const exclude = input.exclude ?? []
    const updated = updateExclusions(
      hidden,
      exclude,
      input.restore ?? [],
      new Set(result.items.map((item) => item.source)),
    )
    const replacements: Replacement[] = []
    if (!input.items.length && before !== undefined && updated === hidden) invalid()
    const manifest: Record<string, MediaEntry> = { ...parseMediaManifest(before ?? '{}') }
    const selected = Object.assign(
      Object.create(null) as Record<string, Asset['uses']>,
      selections(notes),
    )
    const taken = new Set([...Object.keys(manifest), ...Object.keys(selected)])
    const files: Change[] = []
    const assets = new Map(result.items.map((item) => [item.source, item]))
    const revisions = new Map<string, string>()
    const checks: (() => boolean)[] = []
    const changes: string[] = []
    const init = before === undefined
    const runtime = init ? requireEditRuntime(root) : undefined
    const fallbackText =
      input.replace === true && !init ? read(root, folder + '/fallbacks.json') : undefined
    let verifyHelpers: ReturnType<typeof helperCheck> | undefined
    function verify() {
      if (init && requireEditRuntime(root) !== runtime)
        throw new CatalogError('Translation runtime changed. Scan again.')
      try {
        result.verify()
      } catch {
        throw new CatalogError('Scan scope changed. Scan again.')
      }
      if (
        read(root, excludedPath) !== hidden ||
        read(root, selectionPath) !== notes ||
        read(root, manifestPath) !== before
      )
        invalid()
      if (replacements.length && !init) {
        verifyHelpers ??= helperCheck(root, folder)
        verifyHelpers()
        if (!fallbackText || read(root, folder + '/fallbacks.json') !== fallbackText) invalid()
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
        taken.has(key) ||
        (Array.isArray(exclude) && exclude.includes(source)) ||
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
      const prior = Object.hasOwn(manifest, key) ? manifest[key] : undefined
      if (
        prior &&
        (locale === undefined ||
          !prior.variants ||
          prior.type !== asset.type ||
          Object.hasOwn(prior.variants, locale))
      )
        invalid()
      for (const use of uses) {
        if (input.replace === true && !use.manualOnly) replacements.push({ use, source, key })
        else (selected[key] ??= []).push(use)
      }
      const digest = fingerprint(root, source)
      if (digest) checks.push(() => fingerprint(root, source) === digest)
      manifest[key] =
        locale === undefined
          ? { type: asset.type, shared: source }
          : { type: asset.type, variants: { ...prior?.variants, [locale]: source } }
      changes.push(key)
    }
    const to = formatted(manifest)
    try {
      parseMediaManifest(to)
    } catch {
      invalid()
    }
    if (init) {
      for (const [name, content] of Object.entries(mediaFiles(links, runtime))) {
        if (name !== 'manifest.json')
          files.push({ path: folder + '/' + name, from: undefined, to: content })
      }
    }
    if (updated !== hidden) files.push({ path: excludedPath, from: hidden, to: updated })
    if (init || input.items.length) files.push({ path: manifestPath, from: before, to })
    if (input.replace === true && !replacements.length)
      throw new CatalogError('Select at least one editable JSX reference.')
    if (replacements.length) files.push(...rewriteBatch(root, folder, replacements, selected))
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
    return {
      token,
      replaced: replacements.length,
      paths: files.map((file) => file.path),
      count: changes.length,
    }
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
    if (input.action === 'thumbnail') {
      if (
        !current ||
        current.id !== input.id ||
        typeof input.source !== 'string' ||
        !input.source.startsWith('/') ||
        !current.result.items.some((item) => item.type === 'image' && item.source === input.source)
      )
        return {}
      current.result.verify()
      return rasterThumbnail(root, input.source)
    }
    if (input.action === 'migrate') return migration.scan(input)
    if (input.action === 'link') return migration.review(input)
    if (input.action === 'saveLink') return migration.apply(input.token)
    if (input.action === 'scan') return scan()
    if (input.action === 'review') return review(input)
    if (input.action === 'apply') return apply(input.token)
    invalid()
  }
  return { migration, scan, review, apply, handle }
}
