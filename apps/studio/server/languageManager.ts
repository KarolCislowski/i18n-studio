import { languageGuide, localCatalogs, type CatalogLocations } from './languageGuide'
import { LanguageConflict } from './setup/languageChecks'
import { CatalogError } from '@i18n-studio/adapter-json'
import { localeCode } from '../src/shared/localeCode'
import { operation, type LanguageOperation } from './setup/lifecycle'
import { setupChanges } from './setup/changes'

type Setup = ReturnType<typeof setupChanges>
type Change = {
  session: Setup
  defaultLocale: string
  id: string
  code: string
  action?: LanguageOperation['action'] | undefined
}
const manual = 'This project uses a custom integration. Choose a language to see the manual steps.'
const recovery = 'Finish or undo pending setup changes in init first.'
const restart = 'Restart Studio and Next.js to load the updated languages.'

export function languageManager(
  root: string,
  locales: string[],
  stateDirectory?: string,
  locations?: CatalogLocations,
) {
  const directories = locations ? localCatalogs(root, locations) : undefined
  let reviewed: Change | undefined
  let applied: Change | undefined
  let kept: LanguageInfo | undefined
  function inspect(session: Setup): LanguageInfo {
    if (session.applied) return { reason: recovery }
    const installation = session.existing().installation
    if (!installation) return { reason: manual, manual: !!directories }
    const { defaultLocale, canAdd, routed } = installation
    if (installation.missing.length)
      return {
        defaultLocale,
        reason:
          'Existing setup files are missing. Restore your backup or run init to review repairs before adding a language.',
      }
    const project = session.configured
    if (!project?.livePreview) return { reason: manual, manual: !!directories, defaultLocale }
    const expected = [project.directory, ...Object.values(project.featureCatalogs ?? {})]
    if (directories && JSON.stringify(directories) !== JSON.stringify(expected))
      return { reason: restart }
    if (project.locales.join(',') !== locales.join(',')) return { reason: restart }
    if (!canAdd)
      return {
        defaultLocale,
        manual: true,
        reason: routed
          ? 'Review URL routing and language rules manually before adding a language.'
          : 'Review profile storage manually before adding a language.',
      }
    return {
      defaultLocale,
      fallbacks: installation.fallbacks,
      drafts: installation.drafts,
      archived: installation.archived,
      reason: null,
    }
  }
  function info(): LanguageInfo {
    if (applied)
      return {
        pending: { code: applied.code, id: applied.id, action: applied.action },
        reason: null,
      }
    if (kept) return kept
    try {
      return inspect(setupChanges(root, stateDirectory))
    } catch {
      return {
        reason: 'Could not verify this project. Run init to check the setup and recovery history.',
      }
    }
  }
  function review(value: unknown) {
    reviewed = undefined
    const update = typeof value === 'object' ? operation(value) : undefined
    const code =
      update?.action === 'fallback'
        ? Object.keys(update.changes)[0]
        : (update?.code ?? localeCode(value))
    if (
      !code ||
      (!update &&
        (code !== value || locales.some((item) => item.toLowerCase() === code.toLowerCase())))
    )
      throw new CatalogError('Choose a valid language that is not already enabled.')
    if (kept || applied) throw new CatalogError(kept ? restart : recovery)
    const session = setupChanges(root, stateDirectory)
    const status = inspect(session)
    function guide(code: string, conflict?: string) {
      const current = session.configured
      const paths =
        directories ??
        (current ? [current.directory, ...Object.values(current.featureCatalogs ?? {})] : [])
      return languageGuide(root, code, paths, session.existing().installation ?? {}, conflict)
    }
    if (status.manual && !update) return guide(code)
    if (!update && status.archived?.includes(code))
      throw new CatalogError('Reactivate the archived language instead.')
    if (status.reason || !status.defaultLocale) throw new CatalogError(status.reason ?? manual)
    let plan
    try {
      plan = session.maintenance(
        update ? { language: update } : { defaultLocale: status.defaultLocale, add: [code] },
      )
    } catch (error) {
      if (!update && error instanceof LanguageConflict) return guide(code, error.message)
      throw error
    }
    reviewed = {
      session,
      defaultLocale: status.defaultLocale,
      id: plan.id,
      code,
      action: update?.action,
    }
    return {
      ...plan,
      code,
      action: update?.action,
      copyFrom: update?.copyFrom,
      changes: update?.action === 'fallback' ? update.changes : undefined,
    }
  }
  function apply(id: unknown) {
    if (!reviewed || reviewed.id !== id) throw new CatalogError('Review the language change again.')
    const change = reviewed
    reviewed = undefined
    change.session.apply({ maintenance: change.id })
    applied = change
    return info()
  }
  function finish(action: 'keep' | 'undo', id: unknown) {
    if (!applied || applied.id !== id)
      throw new CatalogError('Reopen language settings to check the latest changes.')
    if (action === 'undo') applied.session.undo()
    else {
      applied.session.keep()
      const current = applied.session.existing().installation
      kept = {
        fallbacks: current?.fallbacks ?? {},
        drafts: current?.drafts ?? [],
        archived: current?.archived ?? [],
        defaultLocale: applied.defaultLocale,
        ...(applied.action === 'fallback' ? {} : { added: applied.code }),
        reason: restart,
      }
    }
    applied = undefined
    return info()
  }
  function handle(action: unknown, value: unknown) {
    try {
      switch (action) {
        case 'info':
          return info()
        case 'review':
          return review(value)
        case 'apply':
          return apply(value)
        case 'undo':
        case 'keep':
          return finish(action, value)
        default:
          throw new CatalogError('Unknown language operation.')
      }
    } catch (error) {
      if (error instanceof CatalogError) throw error
      if (error instanceof LanguageConflict)
        throw new CatalogError(error.message + ' Review the language again.')
      throw new CatalogError(
        action === 'undo'
          ? 'Could not undo. Check for later edits or run init to review recovery.'
          : 'Project files changed or could not be updated. Reopen settings or run init to check setup.',
      )
    }
  }
  return { info, review, apply, finish, handle }
}

export type LanguageInfo = {
  fallbacks?: Record<string, string>
  drafts?: string[]
  archived?: string[]
  manual?: boolean
  added?: string
  defaultLocale?: string
  reason: string | null
  pending?: { code: string; id: string; action?: LanguageOperation['action'] | undefined }
}
export type LanguageReview = ReturnType<ReturnType<typeof languageManager>['review']>
