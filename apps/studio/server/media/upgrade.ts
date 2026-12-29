import { requireEditRuntime } from '../integrations/editRuntime'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mediaFiles, parseMarkets, parseMediaManifest } from '../../src/features/media'
import { batchJournal } from '../refactoring/journal'
import { commit, matches, reverse } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'
import { read } from './selection'
import { revision } from './storage'

const helpers = ['client.ts', 'server.ts', 'resolveMedia.ts'] as const
// Only the complete unmodified 1.4 set may be upgraded.
const legacy = {
  'client.ts': 'eb44e52c349c05b3434176c07bd14b0da1fa5ae99eca7b09709b20c5bd45fd5c',
  'server.ts': '10fb1c9035d3b045e8576f821ef1d565dfcdd66e57baf070be2de294dfc75614',
  'resolveMedia.ts': 'f1acbe87880c9c62c4f8e3c2147159df6d192e658b032ba8856e96f6fbb1f007',
}
function snapshot(root: string, folder: string) {
  const runtime = requireEditRuntime(root)
  const current = mediaFiles({}, runtime)
  const files = helpers.map((name) => ({
    name,
    path: folder + '/' + name,
    from: read(root, folder + '/' + name),
    to: current[name],
  }))
  const path = folder + '/markets.json'
  const from = read(root, path)
  if (files.every((file) => file.from === file.to) && from !== undefined) {
    parseMarkets(JSON.parse(from))
    return { version: 'current' as const, changes: [], markets: from }
  }
  if (
    runtime === 'use-intl' ||
    from !== undefined ||
    !files.every((file) => file.from && revision(file.from) === legacy[file.name])
  )
    throw Error(
      'Custom or missing media helpers. Preserve existing files and review the integration manually.',
    )
  const changes: Change[] = files.map(({ path, from, to }) => ({ path, from, to }))
  changes.push({ path, from: undefined, to: current['markets.json'] })
  return { version: 'legacy' as const, changes, markets: undefined }
}
export function helperCheck(root: string, folder: string) {
  const initial = snapshot(root, folder)
  return () => {
    const next = snapshot(root, folder)
    if (initial.version !== next.version || initial.markets !== next.markets)
      throw Error('Media helpers or markets changed. Review again.')
  }
}

type Action = 'upgrade' | 'undo' | 'recover'
export function mediaUpgrade(
  root: string,
  folder: string,
  directory = join(homedir(), '.i18n-studio', 'media'),
) {
  const paths = new Set([...helpers, 'markets.json'].map((name) => folder + '/' + name))
  function validate(files: Change[]) {
    if (
      !Array.isArray(files) ||
      files.length !== paths.size ||
      new Set(files.map((file) => file.path)).size !== paths.size ||
      files.some(
        (file) =>
          !paths.has(file.path) ||
          file.encoding !== undefined ||
          file.to === file.from ||
          [file.from, file.to].some(
            (content) => content !== undefined && typeof content !== 'string',
          ),
      )
    )
      throw Error('Invalid media upgrade record.')
  }
  const journal = batchJournal(root, directory, { validate, retainLast: true })
  function preview(action: Action) {
    const pending = journal.read()
    function plan(changes: Change[], id?: string, inputs?: string[]) {
      return {
        action,
        revision: revision(JSON.stringify([root, folder, action, id, inputs, changes])),
        changes,
      }
    }
    if (action === 'recover') {
      if (!pending) throw Error('No interrupted media upgrade.')
      const remaining = reverse(pending.files).filter((file) => {
        if (matches(root, file)) return true
        if (matches(root, { ...file, from: file.to })) return false
        throw Error('Recovery blocked by edits to ' + file.path)
      })
      return plan(remaining, pending.id)
    }
    if (pending) throw Error('Interrupted media change. Run media recover.')
    const raw = read(root, folder + '/manifest.json')
    const fallback = read(root, folder + '/fallbacks.json')
    if (!raw || !fallback) throw Error('Expected existing media manifest and fallback files.')
    const manifest = parseMediaManifest(raw)
    const inputs = [raw, fallback]
    if (action === 'upgrade') return plan(snapshot(root, folder).changes, undefined, inputs)
    const last = journal.last()
    if (!last || last.label !== 'Media upgrade') throw Error('No media upgrade to undo.')
    if (Object.values(manifest).some((entry) => entry.markets))
      throw Error('Remove market overrides before reverting to older helpers.')
    const changes = reverse(last.files)
    for (const file of changes)
      if (!matches(root, file)) throw Error('Undo blocked by edits to ' + file.path)
    return plan(changes, last.id, inputs)
  }
  function apply(action: Action, expected: string) {
    const pending = journal.read()
    const plan = preview(action)
    if (plan.revision !== expected) throw Error('Media preview changed. Review again.')
    if (action === 'recover') journal.resolve(pending!.id, false)
    else journal.run('Media ' + action, plan.changes, () => commit(root, plan.changes))
    return { action, applied: plan.changes.map((file) => file.path) }
  }
  return { preview, apply }
}
