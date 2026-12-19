import { fallbackPolicy } from './fallbackPolicy'
import { LanguageConflict } from './languageChecks'
import { localeCode } from '../../src/shared/localeCode'
import { record } from '../../src/shared/metadata'
import type { CatalogPlan } from '../../src/features/setup-wizard/catalogPlan'

export type LanguageOperation =
  | { action: 'fallback'; changes: Record<string, string | null>; copyFrom?: never }
  | { action: 'draft' | 'activate' | 'archive'; code: string; copyFrom?: string }

export function operation(input: unknown): LanguageOperation {
  if (
    record(input) &&
    input.action === 'fallback' &&
    record(input.changes) &&
    Object.keys(input).length === 2
  ) {
    const entries = Object.entries(input.changes)
    if (
      !entries.length ||
      entries.length > 100 ||
      entries.some(
        ([code, target]) =>
          localeCode(code) !== code || (target !== null && typeof target !== 'string'),
      )
    )
      throw new LanguageConflict('Check fallback language codes.')
    return { action: 'fallback', changes: input.changes as Record<string, string | null> }
  }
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
    lifecycle: {
      drafts: lifecycle.drafts as string[],
      archived: lifecycle.archived as string[],
      ...('fallbacks' in lifecycle
        ? { fallbacks: fallbackPolicy(lifecycle.fallbacks, policy.locales, lifecycle.drafts) }
        : {}),
    },
  }
}

export function transition<P extends Policy>(policy: P, change: LanguageOperation) {
  const { drafts = [], archived = [] } = policy.lifecycle ?? {}
  const active = policy.locales
  const links = { ...policy.lifecycle?.fallbacks }
  if (change.action === 'fallback') {
    for (const [code, target] of Object.entries(change.changes)) {
      if (!active.includes(code) && !drafts.includes(code))
        throw new LanguageConflict('Choose an active or draft language.')
      if (target === null) delete links[code]
      else links[code] = target
    }
    const lifecycle = {
      drafts,
      archived,
      ...(Object.keys(links).length ? { fallbacks: links } : {}),
    }
    return {
      ...policy,
      lifecycle: drafts.length || archived.length || lifecycle.fallbacks ? lifecycle : undefined,
    }
  }
  const { code, action, copyFrom } = change
  if (action === 'archive') {
    if (Object.values(links).includes(code))
      throw new LanguageConflict('Remove fallback links to ' + code + ' before archiving it.')
    delete links[code]
  }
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
    ...(Object.keys(links).length ? { fallbacks: links } : {}),
  }
  return {
    ...policy,
    locales: next(active, action === 'activate'),
    lifecycle:
      lifecycle.drafts.length || lifecycle.archived.length || lifecycle.fallbacks
        ? lifecycle
        : undefined,
  }
}
