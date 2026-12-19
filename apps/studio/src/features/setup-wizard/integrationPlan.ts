import type { Launch } from './launch'
import {
  supportsLivePreview,
  liveConfig,
  liveOptions,
  previewLayout,
  previewElement,
  previewClient,
  previewRequest,
  fallbackRuntime,
  productionFallback,
  studioConfig,
} from './livePreview'
import { catalogFiles, catalogLoaders, type CatalogPlan } from './catalogPlan'
import type { ProfileFunction } from '../../../server/setup/profileFunctions'
import { profileAdapter, profileWriterAdapter } from './profileAdapter'
import { dependencyPlan } from './dependencyPlan'
import type { ProjectReport } from '../../../server/setup/analyze'
import type { LanguagePolicy } from './resolveLanguage'
import resolver from './resolveLanguage.ts?raw'

export type FileProposal = {
  path: string
  action: 'Create' | 'Review' | 'Update'
  content: string
  summary?: boolean
  before?: string
}
type IntegrationPlan = {
  dependency?: ReturnType<typeof dependencyPlan>['dependency']
  command: string | null
  notes: string[]
  files: FileProposal[]
}

export type SetupPolicy = LanguagePolicy &
  CatalogPlan & {
    profileLookup?: string
    profileWriter?: string
    livePreview?: true
    launch?: Launch
    viewPaths?: string[]
  }

export function requestSource({
  locales,
  defaultLocale,
  strategy,
  features,
  livePreview,
  launch,
  viewPaths,
  lifecycle,
}: SetupPolicy) {
  const profile = strategy === 'profile'
  const profileImport = profile ? "import { getProfileLocale } from './getProfileLocale'\n" : ''
  const lookup = profile ? '  const profile = await getProfileLocale()\n' : ''
  const preference = profile ? "    signedIn: profile !== null,\n    profile: profile ?? '',\n" : ''
  const loaders = catalogLoaders({ locales, ...(features ? { features } : {}) })
  return `${livePreview ? "import { cache } from 'react'\n" : ''}import { cookies, headers } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
${profileImport}import { resolveLanguage } from './resolveLanguage'

${fallbackRuntime({ lifecycle })}const policy = ${JSON.stringify({ locales, defaultLocale, strategy, features, livePreview, launch, viewPaths, lifecycle }, null, 2)} as const

const catalogs = {
${loaders}
}

${livePreview ? 'async function preference() {' : 'export default getRequestConfig(async () => {'}
${lookup}  const { locale } = resolveLanguage(policy, {
${preference}    cookie: (await cookies()).get('NEXT_LOCALE')?.value ?? '',
    browser: (await headers()).get('accept-language') ?? '',
  })
${livePreview ? '  return locale\n}\n\n' + previewRequest({ locales, lifecycle, ...(features ? { features } : {}) }) : ''}${
    lifecycle?.fallbacks
      ? productionFallback
      : `  const load = catalogs[locale as keyof typeof catalogs]
  return { locale, messages: (await load()).default }`
  }
})
`
}

export function pluginSource(base: string) {
  return `import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./${base}/request.ts')`
}

export function nextConfigSource(base: string, livePreview = false) {
  const options = livePreview ? liveOptions : '{}'
  return (
    (livePreview ? liveConfig : '') +
    pluginSource(base) +
    '\n\nexport default withNextIntl(' +
    options +
    ')\n'
  )
}

export function previewFiles(base: string, policy: SetupPolicy): FileProposal[] {
  if (!policy.livePreview) return []
  return [
    { path: 'i18n-studio.config.ts', action: 'Create', content: studioConfig(base, policy) },
    { path: base + '/StudioPreview.tsx', action: 'Create', content: previewClient },
  ]
}

export function wrapSettings(template: string) {
  return template.replace(
    'export default withNextIntl({',
    'export default withNextIntl({ ...studioNextConfig,',
  )
}

export function configSummary(template: string, commonJS = false) {
  const prefix = commonJS ? 'module.exports =' : 'export default'
  const wrapped = wrapSettings(template).replace('export default', prefix)
  return [
    '// Integration excerpt only. Private settings and plugins stay local.',
    '- ' + prefix + ' <existing settings>',
    '+ const studioNextConfig: import("next").NextConfig = <existing settings>',
    ...wrapped
      .trimEnd()
      .split('\n')
      .map((line) => '+ ' + line),
  ].join('\n')
}

export function layoutSummary(mode: 'plain' | 'mixed' | 'prefix', live = false) {
  return (
    'Keep existing imports, metadata, attributes and providers. Resolve the request language in the async layout, set html lang and wrap the body contents in NextIntlClientProvider.' +
    (mode === 'prefix'
      ? ' Move the layout under [locale], adjust relative imports and validate the locale parameter.'
      : mode === 'mixed'
        ? ' Add the language switcher.'
        : '') +
    (live ? ' Add the development inspection component.' : '') +
    (mode === 'plain'
      ? '\n\n+ const locale = await getLocale()\n  <html lang={locale} …>\n  <body …>\n+ <NextIntlClientProvider>\n    …existing body contents…\n+ </NextIntlClientProvider>\n  </body>'
      : '')
  )
}

function proposals(
  project: ProjectReport,
  policy: SetupPolicy,
  lookup?: ProfileFunction,
  writer?: ProfileFunction,
): FileProposal[] {
  const base = project.directories[0] === 'src/app' ? 'src/shared/i18n' : 'shared/i18n'
  const { configs, layout, layoutSource, configSource } = project.integration
  const files: FileProposal[] = []
  const plugin = pluginSource(base)
  if (configs[0] && !configSource && !project.integration.customConfig) {
    files.push({
      path: configs[0],
      action: 'Review',
      content:
        plugin +
        '\n\n// Wrap your existing configuration once with withNextIntl(...).\n// Preserve all other plugins and options.',
    })
  } else
    files.push({
      path: 'next.config.ts',
      ...(project.integration.customConfig
        ? { action: 'Update' as const, summary: true }
        : configSource
          ? { action: 'Update' as const, before: configSource }
          : { action: 'Create' as const }),
      content: project.integration.customConfig
        ? configSummary(nextConfigSource(base, policy.livePreview), project.integration.commonJS)
        : nextConfigSource(base, policy.livePreview).replace(
            /\n/g,
            configSource?.includes('\r\n') ? '\r\n' : '\n',
          ),
    })
  files.push(
    { path: base + '/request.ts', action: 'Create', content: requestSource(policy) },
    { path: base + '/resolveLanguage.ts', action: 'Create', content: resolver },
  )
  if (policy.strategy === 'profile')
    files.push({
      path: base + '/getProfileLocale.ts',
      action: 'Create',
      content: profileAdapter(lookup),
    })
  if (writer)
    files.push({
      path: base + '/saveProfileLocale.ts',
      action: 'Create',
      content: profileWriterAdapter(writer, policy.locales),
    })
  files.push(...catalogFiles(base, policy))
  files.push(...previewFiles(base, policy))
  if (layout && layoutSource) {
    const content = layoutSource
      .replace(/export default (?:async )?function/, 'export default async function')
      .replace(
        'return',
        'const locale = await getLocale()\n  ' +
          (policy.livePreview ? previewLayout() : '') +
          'return',
      )
      .replace(/<html[^>]*>/, '<html lang={locale}>')
      .replace(
        /<body>(\s*)\{children\}/,
        '<body>$1<NextIntlClientProvider>{children}</NextIntlClientProvider>' +
          (policy.livePreview ? previewElement : ''),
      )
    const imports =
      "import { NextIntlClientProvider } from 'next-intl'\nimport { getLocale } from 'next-intl/server'\n\n"
    files.push({
      path: layout,
      action: 'Update',
      before: layoutSource,
      content: (imports + content).replace(/\r?\n/g, layoutSource.includes('\r\n') ? '\r\n' : '\n'),
    })
  } else if (layout && project.integration.customLayout) {
    files.push({
      path: layout,
      action: 'Update',
      summary: true,
      content: layoutSummary('plain', policy.livePreview),
    })
  } else if (layout)
    files.push({
      path: layout,
      action: 'Review',
      content: `import { NextIntlClientProvider } from 'next-intl'
import { getLocale } from 'next-intl/server'

// In your async server layout, keep existing attributes and providers.
const locale = await getLocale()
// Set lang={locale} on <html> and wrap children inside <body>:
<NextIntlClientProvider>{children}</NextIntlClientProvider>`,
    })
  return files
}

export function integrationPlan(project: ProjectReport, policy: SetupPolicy): IntegrationPlan {
  const { integration, intl } = project
  const notes: string[] = []
  const lookup = project.profileLookups.find((item) => item.id === policy.profileLookup)
  const writer = project.profileWriters.find((item) => item.id === policy.profileWriter)
  if (policy.profileWriter !== undefined && (!writer || !lookup || policy.strategy !== 'profile'))
    notes.push('Select the current profile read and save functions again.')
  if (policy.profileLookup !== undefined && (!lookup || policy.strategy !== 'profile'))
    notes.push('The selected profile function changed. Go back and choose it again.')
  if (policy.livePreview && (!supportsLivePreview(project) || policy.locales.includes('profile')))
    notes.push(
      'Live preview requires a local Studio dependency, an unused Studio config path and a supported layout and Next.js config. The language code profile is reserved.',
    )
  if (policy.strategy === 'url') notes.push('URL migration requires a separate file review.')
  if (
    project.router !== 'App Router' ||
    !project.typescript ||
    !/^\s*[~^]?16(?:\.\d+){0,2}$/.test(project.next ?? '')
  )
    notes.push('File previews currently support Next.js 16 App Router projects with TypeScript.')
  if (integration.staticExport)
    notes.push('Static export cannot read cookies or request headers at runtime.')
  if (integration.occupied || integration.existingRequest || integration.plugin)
    notes.push('Review the existing i18n files or plugin before adding a request configuration.')
  if (integration.configs.length > 1)
    notes.push('Resolve multiple Next.js configuration files first.')
  if (
    project.libraries.some((name) => name !== 'next-intl') ||
    (intl && !/^[~^]?4(?:\.\d+){0,2}$/.test(intl))
  )
    notes.push('Check the existing translation dependencies for compatibility with next-intl 4.')
  if (notes.length) return { notes, files: [], command: null }
  const { command, dependency, notes: dependencyNotes } = dependencyPlan(project)
  notes.push(...dependencyNotes)
  if (integration.configIssue) notes.push(integration.configIssue)
  if (integration.layoutIssue) notes.push(integration.layoutIssue)
  if (integration.customLayout || integration.customConfig)
    notes.push(
      'Custom file updates are summarized here. Your original source stays local. Review the resulting files before keeping changes.',
    )
  if (lookup)
    notes.push(
      `The server will call ${lookup.name}() from ${lookup.path} for each request. Confirm it reads the current session and returns a language or null for guests. Studio does not run this function.`,
    )
  else if (policy.strategy === 'profile')
    notes.push(
      'Connect getProfileLocale.ts to your authenticated server session. Until then, requests use the remembered language, browser preferences or the default language.',
    )
  if (writer)
    notes.push(
      `Confirm that ${writer.name}(locale) in ${writer.path} checks the current session and saves only that user’s preference. Call saveProfileLocale from your settings form after an explicit choice. Studio never calls it.`,
    )
  if (integration.aliases)
    notes.push('Existing path aliases stay unchanged. The request module uses relative imports.')
  if (project.routingFiles.length)
    notes.push('Keep existing routing files and check for locale redirects.')
  if (!integration.layout)
    notes.push(
      'Locate the root layout for each route group and connect NextIntlClientProvider manually.',
    )
  return { command, dependency, notes, files: proposals(project, policy, lookup, writer) }
}

export function canApply(report: ProjectReport, files: FileProposal[]) {
  return (
    report.runtimeIntl &&
    !!(report.integration.layoutSource || report.integration.customLayout) &&
    files.length > 0 &&
    files.every((file) => file.action !== 'Review')
  )
}

export function canCreateOnly(report: ProjectReport, files: FileProposal[]) {
  return (
    report.runtimeIntl &&
    !canApply(report, files) &&
    files.some((file) => file.action === 'Create' && file.path.endsWith('/request.ts'))
  )
}
