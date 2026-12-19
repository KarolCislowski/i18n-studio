import {
  studioConfig,
  previewClient,
  previewElement,
} from '../../src/features/setup-wizard/livePreview'
import { matchesConfig } from './customConfig'
import { matchesLayout } from './customLayout'
import { verifiedLaunch } from './devScript'
import { join } from 'node:path'
import { featureDirectories } from '../../src/features/setup-wizard/catalogPlan'
import { usesProfile } from '../../src/features/setup-wizard/routeRules'
import { mixedRequest, policySource } from './mixedFiles'
import { urlConfig, urlRequest, localeLayout } from './urlTemplates'
import { prefixPolicy, mixedPolicy } from './urlMigration'
import { lstatSync, readFileSync } from 'node:fs'
import {
  nextConfigSource,
  requestSource,
  type SetupPolicy,
} from '../../src/features/setup-wizard/integrationPlan'
import type { ProjectReport } from './analyze'
import { projectFile } from './fileChanges'
import { readPolicy } from './lifecycle'
import { validatedPolicy } from './policy'

export function generatedInstallation(root: string, report: ProjectReport) {
  const missing: string[] = []
  function required(path: string) {
    if (
      !lstatSync(projectFile(root, path), { throwIfNoEntry: false }) &&
      /\.json$|\/(?:resolveLanguage|routing)\.ts$/.test(path)
    ) {
      missing.push(path)
      return
    }
    regular(path)
  }
  const app = report.directories[0]
  if (app !== 'app' && app !== 'src/app') return null
  const directory = app === 'app' ? 'shared/i18n' : 'src/shared/i18n'
  function regular(path: string) {
    const file = projectFile(root, path)
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.nlink !== 1) throw Error('Unexpected setup file')
    return { file, stat }
  }
  function catalogs<P extends SetupPolicy>(policy: P) {
    const locales = [...policy.locales, ...(policy.lifecycle?.drafts ?? [])]
    const { features } = policy
    const featureCatalogs = featureDirectories(directory, features)
    for (const dir of [directory, ...Object.values(featureCatalogs)])
      for (const locale of locales) required(dir + '/' + locale + '.json')
    return {
      policy,
      missing,
      project: {
        ...(policy.livePreview
          ? {
              ...(policy.launch ? { launch: verifiedLaunch(root, policy.launch) } : {}),
              livePreview:
                source('i18n-studio.config.ts') === studioConfig(directory, policy) &&
                source(directory + '/StudioPreview.tsx') === previewClient &&
                source(
                  app +
                    (policy.strategy === 'url' && !('routeRules' in policy) ? '/[locale]' : '') +
                    '/layout.tsx',
                ).includes(previewElement),
            }
          : {}),
        directory,
        locales: [...locales],
        ...(features ? { featureCatalogs } : {}),
      },
    }
  }
  function source(path: string) {
    const { file, stat } = regular(path)
    if (stat.size > 1024 * 1024) throw Error('Unexpected setup file size')
    return readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  }
  const request = source(directory + '/request.ts')
  if (request.startsWith("import { currentVisit } from './routeVisit'")) {
    const config = source(directory + '/routePolicy.ts')
    const data = config.slice(config.indexOf(' = ') + 3)
    const raw: unknown = JSON.parse(data)
    if (!raw || typeof raw !== 'object' || !('routeRules' in raw)) return null
    const policy = mixedPolicy(raw)
    if (
      config !== policySource(policy) ||
      request !== mixedRequest(policy) ||
      !matchesConfig(source('next.config.ts'), urlConfig(directory, policy)) ||
      !source(app + '/layout.tsx').includes('<LanguageSwitcher />')
    )
      return null
    regular(app === 'app' ? 'proxy.ts' : 'src/proxy.ts')
    for (const name of [
      'resolveLanguage.ts',
      'routeContext.ts',
      'routeVisit.ts',
      'LanguageSwitcher.tsx',
      'routePreferences.ts',
      'languageSwitch.ts',
      'urlPath.ts',
      'routeRules.ts',
    ])
      required(directory + '/' + name)
    if (policy.strategy === 'profile' || usesProfile(policy.routeRules))
      regular(directory + '/getProfileLocale.ts')
    if (policy.profileWriter) regular(directory + '/saveProfileLocale.ts')
    return catalogs(policy)
  }
  const match = /const policy = (\{[\s\S]*?\n\}) as const/.exec(request)
  if (!match?.[1]) return null
  const raw = JSON.parse(match[1])
  if (raw.prefix) {
    const policy = readPolicy(raw, prefixPolicy)
    if (
      request !== urlRequest(policy) ||
      ![urlConfig(directory, policy), urlConfig(directory, policy, true)].some((template) =>
        matchesConfig(source('next.config.ts'), template),
      ) ||
      (source(app + '/[locale]/layout.tsx') !== localeLayout(policy.livePreview) &&
        !matchesLayout(source(app + '/[locale]/layout.tsx'), 'prefix', !!policy.livePreview))
    )
      return null
    regular(app === 'app' ? 'proxy.ts' : 'src/proxy.ts')
    required(directory + '/routing.ts')
    regular(directory + '/navigation.ts')
    return catalogs(policy)
  }
  const policy = readPolicy(raw, validatedPolicy)
  if (
    request !== requestSource(policy) ||
    !matchesConfig(source('next.config.ts'), nextConfigSource(directory, policy.livePreview)) ||
    (!matchesLayout(source(app + '/layout.tsx'), 'plain', !!policy.livePreview) &&
      !source(app + '/layout.tsx').includes(
        '<NextIntlClientProvider>{children}</NextIntlClientProvider>',
      ))
  )
    return null
  required(directory + '/resolveLanguage.ts')
  if (policy.strategy === 'profile') regular(directory + '/getProfileLocale.ts')
  return catalogs(policy)
}

export function configuredCatalogs(root: string, report: ProjectReport) {
  const generated = generatedInstallation(root, report)
  return generated && !generated.missing.length ? generated.project : null
}

export function catalogPaths(
  root: string,
  project: NonNullable<ReturnType<typeof configuredCatalogs>>,
) {
  return {
    shared: join(root, project.directory),
    features: Object.fromEntries(
      Object.entries(project.featureCatalogs ?? {}).map(([name, path]) => [name, join(root, path)]),
    ),
  }
}
