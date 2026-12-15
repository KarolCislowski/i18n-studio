import type { ProjectReport } from '../../../server/setup/analyze'
import type { LanguagePolicy } from './resolveLanguage'
import resolver from './resolveLanguage.ts?raw'

export type FileProposal = {
  path: string
  action: 'Create' | 'Review' | 'Update'
  content: string
  before?: string
}
type IntegrationPlan = { command: string | null; notes: string[]; files: FileProposal[] }

function requestSource({ locales, defaultLocale, strategy }: LanguagePolicy) {
  const loaders = locales
    .map((tag) => "  '" + tag + "': () => import('./" + tag + ".json'),")
    .join('\n')
  return `import { cookies, headers } from 'next/headers'
import { getRequestConfig } from 'next-intl/server'
import { resolveLanguage } from './resolveLanguage'

const policy = ${JSON.stringify({ locales, defaultLocale, strategy }, null, 2)} as const

const catalogs = {
${loaders}
}

export default getRequestConfig(async () => {
  const { locale } = resolveLanguage(policy, {
    cookie: (await cookies()).get('NEXT_LOCALE')?.value ?? '',
    browser: (await headers()).get('accept-language') ?? '',
  })
  const load = catalogs[locale as keyof typeof catalogs]
  return { locale, messages: (await load()).default }
})
`
}

function proposals(project: ProjectReport, policy: LanguagePolicy): FileProposal[] {
  const base = project.directories[0] === 'src/app' ? 'src/shared/i18n' : 'shared/i18n'
  const { configs, layout, layoutSource, configSource } = project.integration
  const files: FileProposal[] = []
  const plugin = `import createNextIntlPlugin from 'next-intl/plugin'

const withNextIntl = createNextIntlPlugin('./${base}/request.ts')`
  if (configs[0] && !configSource) {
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
      ...(configSource
        ? { action: 'Update' as const, before: configSource }
        : { action: 'Create' as const }),
      content: (plugin + '\n\nexport default withNextIntl({})\n').replace(
        /\n/g,
        configSource?.includes('\r\n') ? '\r\n' : '\n',
      ),
    })
  files.push(
    { path: base + '/request.ts', action: 'Create', content: requestSource(policy) },
    { path: base + '/resolveLanguage.ts', action: 'Create', content: resolver },
  )
  for (const tag of policy.locales)
    files.push({ path: base + '/' + tag + '.json', action: 'Create', content: '{}\n' })
  if (layout && layoutSource) {
    const content = layoutSource
      .replace(/export default (?:async )?function/, 'export default async function')
      .replace('return', 'const locale = await getLocale()\n  return')
      .replace(/<html[^>]*>/, '<html lang={locale}>')
      .replace(
        /<body>(\s*)\{children\}/,
        '<body>$1<NextIntlClientProvider>{children}</NextIntlClientProvider>',
      )
    const imports =
      "import { NextIntlClientProvider } from 'next-intl'\nimport { getLocale } from 'next-intl/server'\n\n"
    files.push({
      path: layout,
      action: 'Update',
      before: layoutSource,
      content: (imports + content).replace(/\r?\n/g, layoutSource.includes('\r\n') ? '\r\n' : '\n'),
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

const commands = new Map([
  ['Yarn', 'yarn add'],
  ['pnpm', 'pnpm add'],
  ['npm', 'npm install'],
  ['Bun', 'bun add'],
])
export function integrationPlan(project: ProjectReport, policy: LanguagePolicy): IntegrationPlan {
  const { integration, manager, intl } = project
  const notes: string[] = []
  if (policy.strategy !== 'browser')
    notes.push(
      'Select Browser preference to preview files. Profile and URL integrations require custom wiring.',
    )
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
  const tool = commands.get(manager)
  const command =
    tool && !intl && !project.pnp && !project.conflictingManagers && !project.workspace
      ? tool + ' next-intl@^4'
      : null
  if (intl) notes.push('next-intl is already declared. Only configuration changes are proposed.')
  else if (!command)
    notes.push(
      'Confirm the package manager and workspace boundaries before adding next-intl 4 to the app.',
    )
  if (integration.aliases)
    notes.push('Existing path aliases stay unchanged. The request module uses relative imports.')
  if (project.routingFiles.length)
    notes.push('Keep existing routing files and check for locale redirects.')
  if (!integration.layout)
    notes.push(
      'Locate the root layout for each route group and connect NextIntlClientProvider manually.',
    )
  return { command, notes, files: proposals(project, policy) }
}

export function canApply(report: ProjectReport, files: FileProposal[]) {
  return (
    report.runtimeIntl &&
    !!report.integration.layoutSource &&
    files.length > 0 &&
    files.every((file) => file.action !== 'Review')
  )
}
