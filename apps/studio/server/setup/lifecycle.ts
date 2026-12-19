import { localeCode } from '../../src/shared/localeCode'
import { record } from '../../src/shared/metadata'
import type { CatalogPlan } from '../../src/features/setup-wizard/catalogPlan'

export type LanguageOperation = {
  code: string
  action: 'draft' | 'activate' | 'archive'
  copyFrom?: string
}

export function operation(input: unknown): LanguageOperation {
  if (
    !record(input) ||
    !input.code ||
    localeCode(input.code) !== input.code ||
    (input.action !== 'draft' && input.action !== 'activate' && input.action !== 'archive') ||
    Object.keys(input).some((k) => !['action', 'code', 'copyFrom'].includes(k)) ||
    ('copyFrom' in input && (input.action !== 'draft' || typeof input.copyFrom !== 'string'))
  )
    throw Error('Invalid language operation')
  return {
    code: input.code as string,
    action: input.action,
    ...(typeof input.copyFrom === 'string' ? { copyFrom: input.copyFrom } : {}),
  }
}

type Policy = CatalogPlan & { livePreview?: true; defaultLocale: string }

// Lifecycle state is accepted only when reopening generated templates, never as wizard input.
export function readPolicy<P extends Policy>(
  raw: unknown,
  validate: (input: unknown) => P,
): P & Pick<CatalogPlan, 'lifecycle'> {
  if (!record(raw)) throw Error('Invalid policy')
  const { lifecycle, ...settings } = raw
  const policy = validate(settings)
  if (lifecycle === undefined) return policy
  if (
    !policy.livePreview ||
    !record(lifecycle) ||
    !Array.isArray(lifecycle.drafts) ||
    !Array.isArray(lifecycle.archived) ||
    [...lifecycle.drafts, ...lifecycle.archived].some(
      (code) => typeof code !== 'string' || localeCode(code) !== code,
    )
  )
    throw Error('Invalid language state')
  const all = [...policy.locales, ...lifecycle.drafts, ...lifecycle.archived]
  if (all.length > 100 || new Set(all.map((code) => code.toLowerCase())).size !== all.length)
    throw Error('Invalid language list')
  return {
    ...policy,
    lifecycle: { drafts: lifecycle.drafts as string[], archived: lifecycle.archived as string[] },
  }
}

export function transition<P extends Policy>(policy: P, change: LanguageOperation) {
  const { code, action, copyFrom } = change
  const { drafts = [], archived = [] } = policy.lifecycle ?? {}
  const active = policy.locales
  const exists = [...active, ...drafts, ...archived].includes(code)
  if (
    !policy.livePreview ||
    code === policy.defaultLocale ||
    (action === 'draft' && exists) ||
    (action === 'activate' && (!exists || active.includes(code))) ||
    (action === 'archive' && (!exists || archived.includes(code))) ||
    (copyFrom !== undefined && ![...active, ...drafts].includes(copyFrom))
  )
    throw Error('Invalid language transition')
  const next = (items: readonly string[], include: boolean) =>
    include ? [...items, code] : items.filter((item) => item !== code)
  const lifecycle = {
    drafts: next(drafts, action === 'draft'),
    archived: next(archived, action === 'archive'),
  }
  return {
    ...policy,
    locales: next(active, action === 'activate'),
    lifecycle: lifecycle.drafts.length || lifecycle.archived.length ? lifecycle : undefined,
  }
}
