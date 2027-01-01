import { validReactUndo } from './reactEdits'
import { manifest, validPath, validateChanges } from '../skills/ownership'
import { validCopyUndo } from './copyLanguage'
import { validUpgradeUndo } from './upgrades'
import { validConfigUndo } from './customConfig'
import { validLayoutUndo } from './customLayout'
import { validScriptUndo } from './devScript'
import { validTemplateUpdate } from './maintenance'
import { safePage } from './migrationPaths'
import { localeLayout } from './urlTemplates'
import { ownerRunning, validatePackageRecord, type PackageRecovery } from './packageRecovery'
import { isSimpleLayout, isEmptyConfig } from './templates'
import { createHash, randomUUID } from 'node:crypto'
import {
  linkSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'

export type Change = {
  encoding?: 'base64'
  path: string
  from: string | undefined
  to: string | undefined
}
type Recovery =
  | PackageRecovery
  | {
      version: 1
      id: string
      phase: 'applying' | 'applied' | 'undoing'
      changes: Change[]
      manual?: true
      dirs: string[]
    }

function validMigrationChange(change: Change, changes: Change[]) {
  if (typeof change?.path !== 'string') return false
  const { path, from, to } = change
  const match = /^((?:src\/)?app\/)(.*)$/.exec(path)
  if (!match)
    return (
      typeof from === 'string' &&
      to === undefined &&
      /^(?:src\/)?(?:proxy|shared\/i18n\/(?:routing|navigation))\.ts$/.test(path)
    )
  const prefix = match[1]!
  const suffix = match[2]!
  const generated = suffix.startsWith('[locale]/')
  const original = generated ? suffix.slice('[locale]/'.length) : suffix
  const source = prefix + original
  if (original !== 'layout.tsx' && !safePage(source)) return false
  const dest = prefix + '[locale]/' + original
  const removed = generated ? changes.find((c) => c?.path === source) : change
  const added = generated ? change : changes.find((c) => c?.path === dest)
  return (
    !!removed &&
    !!added &&
    removed.from === undefined &&
    added.to === undefined &&
    typeof removed.to === 'string' &&
    (original === 'layout.tsx'
      ? (isSimpleLayout(removed.to) &&
          (added.from === localeLayout() || added.from === localeLayout(true))) ||
        (typeof added.from === 'string' && validLayoutUndo(removed.to, added.from, true))
      : removed.to === added.from)
  )
}

function validChanges(changes: Change[]) {
  const skills = changes.filter(
    (c) => typeof c?.path === 'string' && (c.path === manifest || validPath(c.path)),
  )
  if (skills.length) {
    if (!skills.some((c) => c.path === manifest)) return false
    validateChanges(skills)
  }
  const copy = validCopyUndo(changes)
  return changes.every(
    (change) =>
      skills.includes(change) ||
      (copy && change.path.endsWith('.json')) ||
      validChange(change) ||
      validReactUndo(change) ||
      validMigrationChange(change, changes) ||
      validTemplateUpdate(change, changes) ||
      validUpgradeUndo(change),
  )
}
function validChange(change: Change) {
  if (typeof change?.path !== 'string' || typeof change.from !== 'string') return false
  if (
    /^(?:src\/)?features\/[A-Za-z][A-Za-z0-9_-]{0,63}\/i18n\/[a-zA-Z0-9-]+\.json$/.test(change.path)
  )
    return change.to === undefined && change.from === '{}\n'
  if (
    change.path === 'i18n-studio.config.ts' ||
    /^(?:src\/)?shared\/i18n\/StudioPreview\.tsx$/.test(change.path)
  )
    return change.to === undefined
  if (/^src\/shared\/i18n\/studio\/[a-zA-Z0-9-]+\.json$/.test(change.path))
    return change.to === undefined && change.from === '{}\n'
  if (change.path === 'src/shared/i18n/index.ts')
    return (
      change.to === undefined && change.from?.startsWith("import i18n from 'i18next'\n") === true
    )
  if (change.path === 'package.json') return validScriptUndo(change)
  if (change.path === 'next.config.ts')
    return (
      change.to === undefined ||
      (typeof change.to === 'string' &&
        (isEmptyConfig(change.to) || validConfigUndo(change.to, change.from)))
    )
  if (/^(?:src\/)?app\/layout\.tsx$/.test(change.path))
    return (
      typeof change.to === 'string' &&
      (isSimpleLayout(change.to) || validLayoutUndo(change.to, change.from))
    )
  return (
    change.to === undefined &&
    /^(?:src\/)?shared\/i18n\/(?:(?:request|resolveLanguage|routePolicy|routeContext|routeVisit|routePreferences|routeRules|languageSwitch|urlPath)\.ts|LanguageSwitcher\.tsx|getProfileLocale\.ts|saveProfileLocale\.ts|[a-zA-Z0-9-]+\.json)$/.test(
      change.path,
    )
  )
}

export function recoveryStore(
  root: string,
  directory = join(homedir(), '.i18n-studio', 'recovery'),
) {
  const { dev, ino } = lstatSync(root)
  const key = createHash('sha256')
    .update(JSON.stringify([root, dev, ino]))
    .digest('hex')
  const path = join(directory, key + '.json')
  const maxBytes = 128 * 1024 * 1024
  function read(): Recovery | undefined {
    const info = lstatSync(path, { throwIfNoEntry: false })
    if (!info) return
    if (!info.isFile() || info.size > maxBytes) throw Error('Invalid recovery file')
    const record: Recovery = JSON.parse(readFileSync(path, 'utf8'))
    if (typeof record.id !== 'string') throw Error('Invalid recovery ID')
    if (record.version === 2) {
      validatePackageRecord(record)
      return record
    }
    if (
      info.size > 1024 * 1024 ||
      record.version !== 1 ||
      !['applying', 'applied', 'undoing'].includes(record.phase) ||
      !Array.isArray(record.changes) ||
      !record.changes.length ||
      !validChanges(record.changes) ||
      !Array.isArray(record.dirs) ||
      !record.dirs.every(
        (dir) =>
          typeof dir === 'string' &&
          ((dir === 'src/shared/i18n/studio' &&
            record.changes.some((change) => change.path.startsWith(dir + '/'))) ||
            /^(?:src\/)?shared(?:\/i18n)?$/.test(dir) ||
            ((['.agents', '.github', '.claude', '.i18n-studio'].includes(dir.split('/')[0]!) ||
              /^(?:src\/)?app\/\[locale\](?:\/|$)/.test(dir) ||
              /^(?:src\/)?features(?:\/[A-Za-z][A-Za-z0-9_-]{0,63}(?:\/i18n)?)?$/.test(dir)) &&
              record.changes.some((change) => change.path.startsWith(dir + '/')))),
      )
    )
      throw Error('Invalid recovery data')
    return record
  }
  function save(record: Recovery, initial = false) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    if (!lstatSync(directory).isDirectory()) throw Error('Invalid recovery directory')
    const temp = path + '.' + randomUUID()
    const data = JSON.stringify(record)
    if (Buffer.byteLength(data) > (record.version === 1 ? 1024 * 1024 : maxBytes))
      throw Error('Recovery record too large')
    writeFileSync(temp, data, { flag: 'wx', flush: true, mode: 0o600 })
    try {
      if (initial) linkSync(temp, path)
      else renameSync(temp, path)
    } finally {
      if (lstatSync(temp, { throwIfNoEntry: false })) unlinkSync(temp)
    }
    return record
  }
  let current = read()
  if (current?.phase === 'installing' && ownerRunning(current.owner))
    throw Error('An installation is still running. Wait for it to finish before reopening Studio.')
  function check() {
    if (JSON.stringify(read()) !== JSON.stringify(current))
      throw Error('Recovery record changed. Restart the wizard.')
  }
  return {
    get current() {
      return current
    },
    check,
    begin(changes: Change[], dirs: string[], manual = false) {
      check()
      if (current) throw Error('Previous setup found')
      if (!validChanges(changes)) throw Error('Invalid recovery data')
      current = save(
        {
          version: 1,
          id: randomUUID(),
          phase: 'applying',
          changes,
          dirs,
          ...(manual ? { manual: true as const } : {}),
        },
        true,
      )
    },
    beginInstall(changes: Change[]) {
      check()
      if (current) throw Error('Previous setup found')
      const record: PackageRecovery = {
        version: 2,
        id: randomUUID(),
        phase: 'installing',
        owner: process.pid,
        changes,
      }
      validatePackageRecord(record)
      current = save(record, true)
    },
    interruptInstall() {
      check()
      if (current?.version !== 2) throw Error('No installation record')
      current = save({ ...current, phase: 'interrupted' })
    },
    phase(phase: 'applied' | 'undoing') {
      check()
      if (!current) throw Error('No recovery record')
      if (current.version !== 1) throw Error('Unexpected recovery type')
      current = save({ ...current, phase })
    },
    clear() {
      check()
      if (!current) throw Error('No recovery record')
      unlinkSync(path)
      current = undefined
    },
  }
}
