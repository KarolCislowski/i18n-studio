import { CatalogError } from '@i18n-studio/adapter-json'
import { localeCode } from '../src/shared/localeCode'
import { setupChanges } from './setup/changes'

type Setup = ReturnType<typeof setupChanges>
type Change = { session: Setup; defaultLocale: string; id: string; code: string }
const manual =
  'Automatic changes require a wizard-generated live setup. Run init and choose Check existing setup to review the integration.'
const recovery = 'Finish or undo pending setup changes in init first.'
const restart = 'Restart Studio and Next.js to load the updated languages.'

export function languageManager(root: string, locales: string[], stateDirectory?: string) {
  let reviewed: Change | undefined
  let applied: Change | undefined
  let kept: LanguageInfo | undefined
  function inspect(session: Setup) {
    if (session.applied) return { reason: recovery }
    const installation = session.existing().installation
    if (!installation) return { reason: manual }
    const { defaultLocale, canAdd, routed } = installation
    if (installation.missing.length)
      return {
        defaultLocale,
        reason:
          'Existing setup files are missing. Restore your backup or run init to review repairs before adding a language.',
      }
    const project = session.configured
    if (!project?.livePreview) return { reason: manual }
    if (project.locales.join(',') !== locales.join(',')) return { reason: restart }
    if (!canAdd)
      return {
        defaultLocale,
        reason: routed
          ? 'Review URL routing and language rules manually before adding a language.'
          : 'Review profile storage manually before adding a language.',
      }
    return {
      defaultLocale,
      reason: locales.length >= 100 ? 'This setup already has 100 languages.' : null,
    }
  }
  function info(): LanguageInfo {
    if (applied) return { pending: { code: applied.code, id: applied.id }, reason: null }
    if (kept) return kept
    try {
      return inspect(setupChanges(root, stateDirectory))
    } catch {
      return { reason: manual }
    }
  }
  function review(value: unknown) {
    const code = localeCode(value)
    if (
      !code ||
      code !== value ||
      locales.some((item) => item.toLowerCase() === code.toLowerCase())
    )
      throw new CatalogError('Choose a valid language that is not already enabled.')
    if (kept || applied) throw new CatalogError(kept ? restart : recovery)
    const session = setupChanges(root, stateDirectory)
    const status = inspect(session)
    if (status.reason || !status.defaultLocale) throw new CatalogError(status.reason ?? manual)
    const plan = session.maintenance({ defaultLocale: status.defaultLocale, add: [code] })
    reviewed = { session, defaultLocale: status.defaultLocale, id: plan.id, code }
    return { ...plan, code }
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
      kept = { defaultLocale: applied.defaultLocale, added: applied.code, reason: restart }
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
  added?: string
  defaultLocale?: string
  reason: string | null
  pending?: { code: string; id: string }
}
export type LanguageReview = ReturnType<ReturnType<typeof languageManager>['review']>
