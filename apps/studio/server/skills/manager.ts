import { homedir } from 'node:os'
import { join } from 'node:path'
import { batchJournal } from '../refactoring/journal'
import { commit, matches, reverse } from '../setup/fileChanges'
import type { Change } from '../setup/recovery'
import { hash, readText, type Bundle } from './bundle'
import {
  discoveryConflicts,
  inventory,
  layout,
  manifest,
  targets,
  validateChanges,
} from './ownership'

export type Request = {
  action: 'init' | 'remove' | 'update' | 'undo' | 'recover'
  targets?: readonly string[]
}

export function skillManager(
  root: string,
  bundle: Bundle,
  directory = join(homedir(), '.i18n-studio', 'skills'),
) {
  const journal = batchJournal(root, directory, { validate: validateChanges, retainLast: true })
  function inspect() {
    const { owners, issues, installed, outdated, sources } = inventory(root, bundle)
    const recover = !!journal.read()
    if (recover) issues.push('Interrupted operation. Run skills recover.')
    if (outdated) issues.push('Bundle differs. Review skills update.')
    if (owners.includes('copilot') && !issues.length)
      issues.push(...discoveryConflicts(root, bundle, sources))
    return {
      recover,
      outdated: !!outdated,
      targets: owners,
      installed: installed?.bundleVersion ?? null,
      available: bundle.version,
      issues,
    }
  }

  function preview({ action, targets: input = [] }: Request) {
    const selected = targets(input)
    if (
      (action === 'init' && !selected.length) ||
      (selected.length && action !== 'init' && action !== 'remove')
    )
      throw Error('Use --target codex,claude,copilot with init or remove.')
    function plan(changes: Change[], record?: string) {
      const revision = hash(JSON.stringify([root, action, selected, record, changes]))
      return { action, revision, changes, record }
    }
    const pending = journal.read()
    if (action === 'recover') {
      if (!pending) throw Error('No interrupted skill operation.')
      const remaining = reverse(pending.files).filter((file) => {
        if (matches(root, file)) return true
        if (matches(root, { ...file, from: file.to })) return false
        throw Error('Recovery blocked by edits: ' + file.path)
      })
      return plan(remaining, pending.id)
    }
    if (pending) throw Error('Interrupted operation. Run skills recover.')
    if (action === 'undo') {
      const last = journal.last()
      if (!last) throw Error('No skill changes to undo.')
      const changes = reverse(last.files)
      for (const file of changes)
        if (!matches(root, file)) throw Error('Undo blocked by edits: ' + file.path)
      return plan(changes, last.id)
    }
    const state = inventory(root, bundle)
    if (state.issues.length) throw Error(state.issues.join('\n'))
    if (!state.installed && action !== 'init') throw Error('Run skills init first.')
    const owners =
      action === 'remove'
        ? state.owners.filter((agent) => selected.length && !selected.includes(agent))
        : targets([...state.owners, ...selected])
    if (state.outdated && action !== 'update' && owners.length)
      throw Error('Bundle differs. Review skills update first.')
    if (owners.includes('copilot') && action !== 'remove') {
      const conflicts = discoveryConflicts(root, bundle, state.sources)
      if (conflicts.length) throw Error(conflicts.join('\n'))
    }
    const next = layout(bundle, owners, state.installed)
    const changes: Change[] = []
    for (const [path, to] of next.contents) {
      const from = state.sources.get(path)
      if (from === undefined && readText(root, path) !== undefined)
        throw Error('Unowned skill file: ' + path)
      if (from !== to) changes.push({ path, from, to })
    }
    for (const [path, from] of state.sources)
      if (!next.contents.has(path)) changes.push({ path, from, to: undefined })
    if (state.raw !== next.raw) changes.push({ path: manifest, from: state.raw, to: next.raw })
    return plan(changes)
  }
  function apply(request: Request, revision: string) {
    const plan = preview(request)
    if (plan.revision !== revision) throw Error('Preview changed. Review again.')
    if (request.action === 'recover') journal.resolve(plan.record!, false)
    else journal.run('Skills ' + request.action, plan.changes, () => commit(root, plan.changes))
    return { action: plan.action, applied: plan.changes.map((file) => file.path) }
  }
  function doctor() {
    const { targets, installed, available, issues } = inspect()
    if (!installed) issues.push('Skills are not installed.')
    return { targets, installed, available, issues }
  }
  function settingsStatus() {
    const state = inspect()
    return { ...state, undo: !state.recover && !!journal.last() }
  }
  return { doctor, settingsStatus, preview, apply }
}
