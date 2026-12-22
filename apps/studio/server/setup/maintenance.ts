import { activationReadiness } from './activationReadiness'
import { createHash } from 'node:crypto'
import { jsonCatalogs } from '@i18n-studio/adapter-json'

import { copyLanguage } from './copyLanguage'
import { LanguageConflict, catalogConflict, checkPrefix } from './languageChecks'
import { integrationUpgrades } from './upgrades'
import { studioConfig } from '../../src/features/setup-wizard/livePreview'
import { lstatSync, readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { catalogFiles } from '../../src/features/setup-wizard/catalogPlan'
import { requestSource, type FileProposal } from '../../src/features/setup-wizard/integrationPlan'
import resolver from '../../src/features/setup-wizard/resolveLanguage.ts?raw'
import type { ProjectReport } from './analyze'
import { catalogPaths, generatedInstallation } from './configuredCatalogs'
import { projectFile, verifyDestinations } from './fileChanges'
import { mixedPolicy, prefixPolicy } from './urlMigration'
import { mixedRequest, policySource } from './mixedFiles'
import { urlRequest, routingSource } from './urlTemplates'
import { readPolicy, operation, transition } from './lifecycle'
import { validatedPolicy } from './policy'
import type { Change } from './recovery'

type Installation = NonNullable<ReturnType<typeof generatedInstallation>>
type Policy = Installation['policy']

function templates(policy: Policy): Record<string, string> {
  if ('routeRules' in policy)
    return { 'routePolicy.ts': policySource(policy), 'request.ts': mixedRequest(policy) }
  if (policy.strategy === 'url')
    return { 'routing.ts': routingSource(policy), 'request.ts': urlRequest(policy) }
  return { 'request.ts': requestSource(policy) }
}

function describe(root: string, report: ProjectReport) {
  if (report.router !== 'App Router') return null
  const found = generatedInstallation(root, report)
  if (!found) return null
  const {
    policy,
    missing,
    project: { directory },
  } = found
  const routed = 'routeRules' in policy || policy.strategy === 'url'
  const upgrades =
    policy.strategy === 'url' && !('routeRules' in policy)
      ? integrationUpgrades(root, directory, policy)
      : { files: [], manual: [] }
  const writer = lstatSync(projectFile(root, directory + '/saveProfileLocale.ts'), {
    throwIfNoEntry: false,
  })
  return {
    found,
    upgrades,
    settings: {
      upgrade: { paths: upgrades.files.map((file) => file.path), manual: upgrades.manual },
      locales: [...policy.locales],
      drafts: policy.lifecycle?.drafts ?? [],
      archived: policy.lifecycle?.archived ?? [],
      fallbacks: policy.lifecycle?.fallbacks ?? {},
      defaultLocale: policy.defaultLocale,
      missing,
      routed,
      mixed: 'routeRules' in policy,
      writer: !!writer,
      canAdd:
        !writer &&
        (!routed ||
          (policy.livePreview === true &&
            !('routeRules' in policy) &&
            !missing.length &&
            !upgrades.manual.length &&
            !upgrades.files.length)),
    },
  }
}
export function installationInfo(root: string, report: ProjectReport) {
  try {
    return describe(root, report)?.settings ?? null
  } catch {
    return null
  }
}
export function maintenancePlan(root: string, report: ProjectReport, input: unknown) {
  const current = describe(root, report)
  if (!current || !input || typeof input !== 'object') throw Error('Unsupported installation')
  if (isDeepStrictEqual(input, { upgrade: true })) {
    if (current.upgrades.manual.length || current.settings.missing.length)
      throw Error('Review integration files first')
    return prepare(root, current.upgrades.files, input, current.settings)
  }
  const update = 'language' in input ? operation(input.language) : undefined
  const { defaultLocale, add } = update
    ? { defaultLocale: current.settings.defaultLocale, add: [] }
    : (input as Record<string, unknown>)
  if (
    !isDeepStrictEqual(input, update ? { language: update } : { defaultLocale, add }) ||
    !Array.isArray(add) ||
    (!current.settings.canAdd && (add.length || update)) ||
    (update && (current.settings.missing.length || !current.found.project.livePreview))
  )
    throw Error('Invalid settings')
  const {
    policy,
    missing,
    project: { directory },
  } = current.found
  const candidate = update
    ? transition(policy, update)
    : { ...policy, defaultLocale, locales: [...policy.locales, ...add] }
  const next =
    'routeRules' in candidate
      ? mixedPolicy(candidate)
      : candidate.strategy === 'url'
        ? readPolicy(candidate, prefixPolicy)
        : readPolicy(candidate, validatedPolicy)
  const activating = update?.action === 'activate' ? [update.code] : add
  const routes =
    next.strategy === 'url'
      ? activating.length && !('routeRules' in next)
        ? {
            strategy: 'url' as const,
            prefix: next.prefix,
            pages: checkPrefix(root, next, activating),
          }
        : undefined
      : { strategy: next.strategy }
  const fingerprints: string[] = []
  if (update?.action === 'activate') {
    const paths = catalogPaths(root, current.found.project)
    for (const file of catalogFiles(directory, { ...next, locales: activating })) {
      const path = projectFile(root, file.path)
      const stat = lstatSync(path)
      if (!stat.isFile() || stat.nlink !== 1) throw Error('Missing language catalog')
      fingerprints.push(createHash('sha256').update(readFileSync(path)).digest('hex'))
    }
    jsonCatalogs(paths.shared, activating, paths.features).list()
  }
  const before = templates(policy)
  const after = templates(next)
  const files: FileProposal[] = []
  const create = (path: string, content: string) => files.push({ path, content, action: 'Create' })
  for (const path of missing) {
    if (path.endsWith('.json')) create(path, '{}\n')
    if (path.endsWith('/resolveLanguage.ts')) create(path, resolver)
  }
  for (const [name, content] of Object.entries(after)) {
    const path = directory + '/' + name
    if (missing.includes(path)) {
      create(path, content)
      continue
    }
    const original = readFileSync(projectFile(root, path), 'utf8')
    if (original.replaceAll('\r\n', '\n') !== before[name])
      throw new LanguageConflict(
        'Preserve local edits in ' + path + ' and merge the new language manually.',
      )
    if (before[name] !== content)
      files.push({
        path,
        action: 'Update',
        before: original,
        content: original.includes('\r\n') ? content.replaceAll('\n', '\r\n') : content,
      })
  }
  if (policy.livePreview && studioConfig(directory, policy) !== studioConfig(directory, next)) {
    const path = 'i18n-studio.config.ts'
    const original = studioConfig(directory, policy)
    if (readFileSync(projectFile(root, path), 'utf8') !== original)
      throw Error('Review customized Studio config')
    files.push({ path, action: 'Update', before: original, content: studioConfig(directory, next) })
  }
  if (!isDeepStrictEqual(policy.lifecycle?.fallbacks ?? {}, next.lifecycle?.fallbacks ?? {})) {
    const path = directory + '/media/fallbacks.json'
    const file = projectFile(root, path)
    const stat = lstatSync(file, { throwIfNoEntry: false })
    const manifest = lstatSync(projectFile(root, directory + '/media/manifest.json'), {
      throwIfNoEntry: false,
    })
    if (stat && manifest?.isFile() && manifest.nlink === 1) {
      const before = JSON.stringify(policy.lifecycle?.fallbacks ?? {}, null, 2) + '\n'
      if (!stat.isFile() || stat.nlink !== 1 || readFileSync(file, 'utf8') !== before)
        throw new LanguageConflict(
          'Preserve local edits in ' + path + ' and merge fallbacks manually.',
        )
      files.push({
        path,
        action: 'Update',
        before,
        content: JSON.stringify(next.lifecycle?.fallbacks ?? {}, null, 2) + '\n',
      })
    }
  }
  const createLocales = update?.action === 'draft' ? [update.code] : add
  if (createLocales.length) {
    const catalogs = catalogFiles(directory, { ...next, locales: createLocales })
    for (const file of catalogs) {
      const conflict = catalogConflict(root, file.path)
      if (conflict) throw new LanguageConflict(conflict)
    }
    files.push(
      ...(update?.copyFrom
        ? copyLanguage(root, current.found.project, update.copyFrom, update.code, catalogs)
        : catalogs),
    )
  }
  const readiness =
    routes && activating.length === 1 && current.found.project.livePreview && !missing.length
      ? activationReadiness(
          root,
          catalogPaths(root, current.found.project),
          [...policy.locales],
          activating[0]!,
          update?.action === 'activate',
          routes,
        )
      : undefined
  return { ...prepare(root, files, input, current.settings), fingerprints, readiness }
}

function prepare(
  root: string,
  files: FileProposal[],
  input: unknown,
  settings: NonNullable<ReturnType<typeof describe>>['settings'],
) {
  if (!files.length) throw Error('No changes')
  const changes = files.map((file) => ({ path: file.path, from: file.before, to: file.content }))
  const dirs = verifyDestinations(root, changes)
  if (Buffer.byteLength(JSON.stringify({ changes, dirs })) > 950000) throw Error('Review too large')
  return { files, changes, dirs, input, settings }
}

// Only allow the recovery journal to restore exact generated modules.
export function validTemplateUpdate(change: Change, changes: Change[]) {
  if (
    typeof change?.path !== 'string' ||
    typeof change.from !== 'string' ||
    typeof change.to !== 'string'
  )
    return false
  if (/^(?:src\/)?shared\/i18n\/media\/fallbacks\.json$/.test(change.path)) {
    const config = changes.find((row) => row?.path === 'i18n-studio.config.ts')
    if (!config || !validTemplateUpdate(config, changes)) return false
    return (['from', 'to'] as const).every((side) => {
      const settings = JSON.parse(config[side]?.slice('export default '.length) ?? '{}')
      return (
        change.path === settings.messages + '/media/fallbacks.json' &&
        change[side] === JSON.stringify(settings.fallbacks ?? {}, null, 2) + '\n'
      )
    })
  }
  if (change.path === 'i18n-studio.config.ts') {
    const request = changes.find((row) =>
      /^(?:src\/)?shared\/i18n\/(request|routePolicy)\.ts$/.test(row?.path),
    )
    if (!request) return false
    try {
      return (['from', 'to'] as const).every((side) => {
        const text = request[side] ?? ''
        const mixed = request.path.endsWith('/routePolicy.ts')
        const data = mixed
          ? text.slice(text.indexOf(' = ') + 3)
          : /const policy = (\{[\s\S]*?\n\}) as const/.exec(text)?.[1]
        if (!data) return false
        const raw = JSON.parse(data)
        const policy = mixed
          ? mixedPolicy(raw)
          : raw.prefix
            ? readPolicy(raw, prefixPolicy)
            : readPolicy(raw, validatedPolicy)
        return (
          policy.livePreview &&
          change[side] ===
            studioConfig(request.path.slice(0, request.path.lastIndexOf('/')), policy)
        )
      })
    } catch {
      return false
    }
  }
  const match = /^((?:src\/)?shared\/i18n\/)(request|routing|routePolicy)\.ts$/.exec(change.path)
  if (!match) return false
  const [, directory, name] = match
  try {
    return (['from', 'to'] as const).every((side) => {
      const text = change[side]!.replaceAll('\r\n', '\n')
      if (name === 'routePolicy') {
        const policy = mixedPolicy(JSON.parse(text.slice(text.indexOf(' = ') + 3)))
        return text === policySource(policy)
      }
      const request =
        name === 'request'
          ? text
          : changes
              .find((row) => row.path === directory + 'request.ts')
              ?.[side]?.replaceAll('\r\n', '\n')
      const data = request && /const policy = (\{[\s\S]*?\n\}) as const/.exec(request)?.[1]
      if (!data) return false
      const raw = JSON.parse(data)
      const policy = raw.prefix ? readPolicy(raw, prefixPolicy) : readPolicy(raw, validatedPolicy)
      return text === templates(policy)[name + '.ts']
    })
  } catch {
    return false
  }
}
