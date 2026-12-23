import { randomUUID } from 'node:crypto'
import { CatalogError } from '@i18n-studio/adapter-json'
import { recoveryStore } from '../setup/recovery'
import { skillManager, type Request } from './manager'
import { loadBundle } from './bundle'
import { targets } from './ownership'

function parse(value: unknown): Request {
  if (value && typeof value === 'object' && 'action' in value) {
    const { action } = value
    if (
      (action === 'update' || action === 'undo' || action === 'recover') &&
      Object.keys(value).length === 1
    )
      return { action }
    if (
      (action === 'init' || action === 'remove') &&
      'targets' in value &&
      Object.keys(value).length === 2 &&
      Array.isArray(value.targets) &&
      value.targets.length > 0 &&
      value.targets.length <= 3 &&
      value.targets.every((item) => typeof item === 'string')
    ) {
      return { action, targets: targets(value.targets) }
    }
  }
  throw new CatalogError('Choose an agent action and review the files.')
}

export function agentSettings(root: string, manager: () => ReturnType<typeof skillManager>) {
  const previews = new Map<string, { request: Request; revision: string }>()
  function ready() {
    if (recoveryStore(root).current)
      throw new CatalogError('Keep or undo pending setup changes in the wizard first.')
    return manager()
  }
  function status() {
    return ready().settingsStatus()
  }
  function preview(input: unknown) {
    const request = parse(input)
    const plan = ready().preview(request)
    const id = randomUUID()
    if (previews.size >= 32) previews.delete(previews.keys().next().value!)
    previews.set(id, { request, revision: plan.revision })
    return { id, action: plan.action, files: plan.changes }
  }
  function apply(input: unknown) {
    if (
      !input ||
      typeof input !== 'object' ||
      !('id' in input) ||
      typeof input.id !== 'string' ||
      !('confirm' in input) ||
      input.confirm !== true ||
      Object.keys(input).length !== 2
    )
      throw new CatalogError('Confirm the reviewed skill changes first.')
    const plan = previews.get(input.id)
    if (!plan) throw new CatalogError('The preview expired. Review skill changes again.')
    previews.delete(input.id)
    return ready().apply(plan.request, plan.revision)
  }
  return { status, preview, apply }
}

export function agentHandler(root: string, bundleRoot: string) {
  const settings = agentSettings(root, () => skillManager(root, loadBundle(bundleRoot)))
  return (action: unknown, input: unknown) => {
    try {
      if (action === 'status') return settings.status()
      if (action === 'preview') return settings.preview(input)
      if (action === 'apply') return settings.apply(input)
      throw new CatalogError('Unknown skill action.')
    } catch (error) {
      if (error instanceof CatalogError) throw error
      if (
        error instanceof Error &&
        /^(Unowned skill file: |Locally modified: |Missing: |Undo blocked by edits: |Recovery blocked by edits: |Preview changed\.)/.test(
          error.message,
        )
      )
        throw new CatalogError(error.message)
      throw new CatalogError(
        'Cannot verify agent files. Run dev-i18n-studio skills doctor and refresh.',
      )
    }
  }
}
