import { batchJournal } from '../refactoring/journal'
import { commit } from '../setup/fileChanges'
import { validateChanges } from './ownership'
import { afterEach, beforeEach, expect, it } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  symlinkSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { skillManager } from './manager'
import { loadBundle } from './bundle'
const bundle = loadBundle(resolve('packages/cli/skills'))
const manifest = '.i18n-studio/skills-manifest.json'
const entry = '.agents/skills/i18n-studio-audit/SKILL.md'
let dir: string, root: string, history: string
const read = (path: string) => readFileSync(join(root, path), 'utf8')
const write = (path: string, value: string) => writeFileSync(join(root, path), value)
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'skills-'))
  root = join(dir, 'app')
  mkdirSync(root)
  history = join(dir, 'history')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))
const manager = () => skillManager(root, bundle, history)
const init = { action: 'init', targets: ['codex', 'copilot'] } as const
function install() {
  const m = manager()
  m.apply(init, m.preview(init).revision)
}
it('shares a portable skill with Copilot and keeps the remaining owner on removal', () => {
  const m = manager()
  expect(m.preview(init).changes).toHaveLength(Object.keys(bundle.files).length + 1)
  expect(existsSync(join(root, manifest))).toBe(false)
  install()
  expect(m.preview(init).changes).toHaveLength(0)
  expect(
    JSON.parse(read(manifest)).files.find((f: { path: string }) => f.path === entry).targets,
  ).toEqual(['codex', 'copilot'])
  const remove = { action: 'remove', targets: ['codex'] } as const
  m.apply(remove, m.preview(remove).revision)
  expect(read(entry)).toContain('i18n-studio-audit')
  expect(existsSync(join(root, '.agents/skills/i18n-studio-audit/agents/openai.yaml'))).toBe(false)
  expect(m.doctor().issues).toEqual([])
})
it('previews updates, rejects stale content and undoes the last batch across sessions', () => {
  install()
  write('i18n-studio.agents.json', '{"tone":"formal"}')
  const old = read(entry)
  const next = skillManager(
    root,
    {
      ...bundle,
      version: '2.0.0',
      files: { ...bundle.files, 'i18n-studio-audit/SKILL.md': 'updated' },
    },
    history,
  )
  const update = { action: 'update' } as const
  const revision = next.preview(update).revision
  expect(next.doctor().issues.length).toBeGreaterThan(0)
  write(entry, 'custom')
  expect(() => next.apply(update, revision)).toThrow()
  expect(read(entry)).toBe('custom')
  write(entry, old)
  next.apply(update, revision)
  expect(read(entry)).toBe('updated')
  const undo = { action: 'undo' } as const
  const plan = manager().preview(undo)
  write(entry, 'edited later')
  expect(() => manager().apply(undo, plan.revision)).toThrow()
  write(entry, 'updated')
  manager().apply(undo, plan.revision)
  expect(read(entry)).toBe(old)
  expect(read('i18n-studio.agents.json')).toBe('{"tone":"formal"}')
})
it('rejects foreign files, missing files, unsafe paths and unsupported metadata', () => {
  mkdirSync(join(root, '.agents/skills/i18n-studio-audit'), { recursive: true })
  write(entry, 'local')
  expect(() => manager().preview(init)).toThrow(/unowned/i)
  rmSync(join(root, entry))
  install()
  const original = JSON.parse(read(manifest))
  write(manifest, JSON.stringify({ ...original, schemaVersion: 9 }))
  expect(() => manager().preview({ action: 'remove' })).toThrow()
  write(
    manifest,
    JSON.stringify({ ...original, files: [{ ...original.files[0], path: '../private' }] }),
  )
  expect(() => manager().preview({ action: 'remove' })).toThrow()
  write(manifest, JSON.stringify(original))
  rmSync(join(root, entry))
  expect(manager().doctor().issues.join()).toMatch(/missing/i)
  expect(() => manager().preview({ action: 'update' })).toThrow()
})
it('rejects symlink destinations and targets without verified support', () => {
  symlinkSync(dir, join(root, '.agents'), 'dir')
  expect(() => manager().preview(init)).toThrow()
  expect(() => manager().preview({ action: 'init', targets: ['cursor'] })).toThrow()
})

it('recovers only interrupted writes and stops on subsequent local edits', () => {
  const m = manager()
  const plan = m.preview(init)
  const journal = batchJournal(root, history, { validate: validateChanges, retainLast: true })
  expect(() =>
    journal.run('Skills init', plan.changes, () => {
      commit(root, plan.changes.slice(0, 1))
      throw Error('interrupted')
    }),
  ).toThrow()
  expect(m.doctor().issues.join()).toMatch(/recover/i)
  expect(() => m.preview(init)).toThrow(/recover/i)
  const recover = { action: 'recover' } as const
  const recovery = m.preview(recover)
  expect(recovery.changes).toHaveLength(1)
  const original = read(entry)
  write(entry, 'custom')
  expect(() => m.apply(recover, recovery.revision)).toThrow(/edits/i)
  write(entry, original)
  m.apply(recover, recovery.revision)
  expect(existsSync(join(root, entry))).toBe(false)
  install()
})
it('protects foreign Copilot discovery paths and rejects incomplete ownership', () => {
  const foreign = entry.replace('.agents', '.github')
  mkdirSync(join(root, foreign, '..'), { recursive: true })
  write(foreign, 'local')
  expect(() => manager().preview(init)).toThrow(/unowned/i)
  rmSync(join(root, foreign))
  install()
  const data = JSON.parse(read(manifest))
  data.files = data.files.slice(1)
  write(manifest, JSON.stringify(data))
  expect(() => manager().preview({ action: 'remove' })).toThrow(/manifest/i)
})
it('requires explicit update when the bundle contents drift under the same version', () => {
  install()
  const changed = skillManager(
    root,
    { ...bundle, files: { ...bundle.files, 'i18n-studio-audit/SKILL.md': 'new' } },
    history,
  )
  expect(changed.doctor().issues.join()).toMatch(/update/i)
  expect(() => changed.preview({ action: 'remove', targets: ['copilot'] })).toThrow(/update/i)
})

it('requires a current Settings preview and explicit approval for each agent edit', async () => {
  const { agentSettings } = await import('./settings')
  const api = agentSettings(root, () => manager())
  expect(api.status().installed).toBeNull()
  for (const request of [
    { action: 'remove' },
    { action: 'init', targets: ['cursor'] },
    { action: 'unknown' },
    { action: 'init', targets: ['codex'], changes: [] },
  ])
    expect(() => api.preview(request)).toThrow()
  const plan = api.preview(init)
  expect(existsSync(join(root, entry))).toBe(false)
  expect(() => api.apply({ id: plan.id })).toThrow()
  expect(() => api.apply({ id: 'invalid', confirm: true })).toThrow()
  const approval = { id: plan.id, confirm: true }
  api.apply(approval)
  expect(api.status()).toMatchObject({ targets: ['codex', 'copilot'], undo: true, recover: false })
  expect(() => api.apply(approval)).toThrow()
  const removal = api.preview({ action: 'remove', targets: ['codex'] })
  write(entry, 'custom')
  expect(() => api.apply({ id: removal.id, confirm: true })).toThrow()
  expect(read(entry)).toBe('custom')
})
it('recovers interrupted CLI skill writes through Settings', async () => {
  const { agentSettings } = await import('./settings')
  const api = agentSettings(root, () => manager())
  const plan = manager().preview(init)
  const journal = batchJournal(root, history, { validate: validateChanges, retainLast: true })
  expect(() =>
    journal.run('Skills init', plan.changes, () => {
      commit(root, plan.changes.slice(0, 1))
      throw Error('interrupted')
    }),
  ).toThrow()
  expect(api.status().recover).toBe(true)
  const recovery = api.preview({ action: 'recover' })
  api.apply({ id: recovery.id, confirm: true })
  expect(api.status().recover).toBe(false)
  expect(existsSync(join(root, entry))).toBe(false)
})
it('allows removal of all selected owners from an older bundle without rewriting skills', async () => {
  install()
  const { agentSettings } = await import('./settings')
  const api = agentSettings(root, () =>
    skillManager(root, { ...bundle, version: '2.0.0' }, history),
  )
  expect(api.status().outdated).toBe(true)
  expect(() => api.preview({ action: 'remove', targets: ['codex'] })).toThrow()
  const plan = api.preview({ action: 'remove', targets: ['codex', 'copilot'] })
  expect(plan.files.every((file) => file.to === undefined)).toBe(true)
  api.apply({ id: plan.id, confirm: true })
  expect(api.status().installed).toBeNull()
})

it('upgrades the shared audit-only installation without adopting new foreign files and restores it on undo', () => {
  const legacy = skillManager(
    root,
    {
      version: '1.0.0',
      files: Object.fromEntries(
        Object.entries(bundle.files).filter(([path]) => path.startsWith('i18n-studio-audit/')),
      ),
    },
    history,
  )
  const request = { action: 'init', targets: ['codex', 'claude', 'copilot'] } as const
  legacy.apply(request, legacy.preview(request).revision)
  const saved = read(manifest)
  const current = manager()
  expect(current.settingsStatus().outdated).toBe(true)
  const update = { action: 'update' } as const
  const plan = current.preview(update)
  expect(plan.changes).toHaveLength(7 * 3 + 1)
  const file = '.claude/skills/i18n-studio-translate/SKILL.md'
  mkdirSync(join(root, file, '..'), { recursive: true })
  write(file, 'foreign')
  expect(() => current.apply(update, plan.revision)).toThrow(/unowned/i)
  expect(read(manifest)).toBe(saved)
  expect(read(file)).toBe('foreign')
  rmSync(join(root, file))
  current.apply(update, plan.revision)
  expect(read(file)).toBe(bundle.files['i18n-studio-translate/SKILL.md'])
  expect(current.doctor().issues).toEqual([])
  expect(existsSync(join(root, '.github/skills'))).toBe(false)
  const undo = { action: 'undo' } as const
  current.apply(undo, current.preview(undo).revision)
  expect(read(manifest)).toBe(saved)
  expect(legacy.doctor().issues).toEqual([])
  expect(existsSync(join(root, file))).toBe(false)
})

it('ships a working required market example with matching caption scope in the media skill', async () => {
  const { parseMediaManifest, resolveMedia, resolveMediaDetails } =
    await import('../../src/features/media')
  const guide = bundle.files['i18n-studio-media/SKILL.md']!
  const example = guide.split('```json')[1]?.split('```')[0]
  expect(example).toBeTruthy()
  const media = parseMediaManifest(example!)
  expect(resolveMedia(media, 'tour.film', 'pl', {}, 'dk')).toEqual({ status: 'missing' })
  expect(resolveMediaDetails(media, 'tour.film', 'pl', {}, 'se').captions).toEqual({
    srcLang: 'pl',
    src: '/media/se/pl.vtt',
  })
})
it('connects the review workflow to the bundled market guidance', () => {
  const review = bundle.files['i18n-studio-review/SKILL.md']!
  const companion = review.match(/\$(i18n-studio-media)\b/)?.[1]
  expect(companion).toBeDefined()
  expect(bundle.files[companion + '/SKILL.md']).toBeTruthy()
})
