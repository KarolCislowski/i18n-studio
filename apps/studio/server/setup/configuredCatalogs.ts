import { urlConfig, urlRequest, localeLayout } from './urlTemplates'
import { prefixPolicy } from './urlMigration'
import { lstatSync, readFileSync } from 'node:fs'
import { pluginSource, requestSource } from '../../src/features/setup-wizard/integrationPlan'
import type { ProjectReport } from './analyze'
import { projectFile } from './fileChanges'
import { validatedPolicy } from './policy'

export function configuredCatalogs(root: string, report: ProjectReport) {
  const app = report.directories[0]
  if (app !== 'app' && app !== 'src/app') return null
  const directory = app === 'app' ? 'shared/i18n' : 'src/shared/i18n'
  function regular(path: string) {
    const file = projectFile(root, path)
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.nlink !== 1) throw Error('Unexpected setup file')
    return { file, stat }
  }
  function source(path: string) {
    const { file, stat } = regular(path)
    if (stat.size > 1024 * 1024) throw Error('Unexpected setup file size')
    return readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
  }
  const request = source(directory + '/request.ts')
  const match = /const policy = (\{[\s\S]*?\n\}) as const/.exec(request)
  if (!match?.[1]) return null
  const raw = JSON.parse(match[1])
  if (raw.prefix) {
    const policy = prefixPolicy(raw)
    if (
      request !== urlRequest(policy) ||
      ![urlConfig(directory, policy), urlConfig(directory, policy, true)].includes(
        source('next.config.ts'),
      ) ||
      source(app + '/[locale]/layout.tsx') !== localeLayout
    )
      return null
    regular(app === 'app' ? 'proxy.ts' : 'src/proxy.ts')
    regular(directory + '/routing.ts')
    regular(directory + '/navigation.ts')
    for (const locale of policy.locales) regular(directory + '/' + locale + '.json')
    return { directory, locales: policy.locales }
  }
  const policy = validatedPolicy(raw)
  if (
    request !== requestSource(policy) ||
    source('next.config.ts') !==
      pluginSource(directory) + '\n\nexport default withNextIntl({})\n' ||
    !source(app + '/layout.tsx').includes(
      '<NextIntlClientProvider>{children}</NextIntlClientProvider>',
    )
  )
    return null
  regular(directory + '/resolveLanguage.ts')
  if (policy.strategy === 'profile') regular(directory + '/getProfileLocale.ts')
  for (const locale of policy.locales) regular(directory + '/' + locale + '.json')
  return { directory, locales: policy.locales }
}
