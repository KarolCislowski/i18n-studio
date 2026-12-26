import { applyCustomFiles, UnsupportedLayout } from './customFiles'
import { verifyViewPages } from '../../src/features/setup-wizard/viewRoutes'
import { catalogFiles } from '../../src/features/setup-wizard/catalogPlan'
import { usesProfile } from '../../src/features/setup-wizard/routeRules'
import { validatedRules, type MixedPolicy } from './mixedPolicy'
import { mixedFiles } from './mixedFiles'
import { safePage } from './migrationPaths'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { routePlan } from '../../src/features/setup-wizard/routePlan'
import {
  canApply,
  configSummary,
  layoutSummary,
  integrationPlan,
  previewFiles,
} from '../../src/features/setup-wizard/integrationPlan'
import { urlPlan } from '../../src/features/setup-wizard/urlDraft'
import { validatedPolicy, featureSettings } from './policy'
import { nextFramework } from './routes'
import type { ProjectReport } from './analyze'
import type { Change } from './recovery'
import { projectFile, verifyDestinations } from './fileChanges'
import {
  urlConfig,
  urlRequest,
  routingSource,
  localeLayout,
  proxySource,
  navigationSource,
  type PrefixSetup,
} from './urlTemplates'

export type MigrationReview = {
  id?: string
  reason?: string
  moves: { from: string; to: string }[]
  files: { path: string; content: string; summary?: boolean; before?: string }[]
}
class ManualMigration extends Error {}
function manual(reason: string): never {
  throw new ManualMigration(reason)
}

export function prefixPolicy(raw: unknown): PrefixSetup {
  if (!raw || typeof raw !== 'object') throw Error('Invalid settings')
  const input = raw as Record<string, unknown>
  if (input.prefix === 'domain' || input.domains || input.slugs)
    manual(
      'Domain routing and translated segments require manual integration. Use the downloaded route plan.',
    )
  if (input.prefix !== 'always' && input.prefix !== 'as-needed') throw Error('Invalid prefix')
  const { locales, defaultLocale, viewPaths, launch } = validatedPolicy({
    locales: input.locales,
    defaultLocale: input.defaultLocale,
    strategy: 'browser',
    ...('launch' in input ? { launch: input.launch } : {}),
    ...('viewPaths' in input ? { viewPaths: input.viewPaths } : {}),
    ...('livePreview' in input ? { livePreview: input.livePreview } : {}),
  })
  const { options, error } = urlPlan(
    {
      prefix: input.prefix,
      basePath: typeof input.basePath === 'string' ? input.basePath : '',
      siteDomain: typeof input.siteDomain === 'string' ? input.siteDomain : '',
      domains: {},
      segments: [],
    },
    locales,
  )
  const policy = {
    strategy: 'url',
    ...(input.livePreview === true ? { livePreview: true as const } : {}),
    ...(launch ? { launch } : {}),
    ...(viewPaths ? { viewPaths } : {}),
    ...featureSettings(input.features),
    locales,
    defaultLocale,
    prefix: input.prefix,
    ...(options.basePath ? { basePath: options.basePath } : {}),
    ...(options.siteDomain ? { siteDomain: options.siteDomain } : {}),
  } as const
  if (error || !isDeepStrictEqual(policy, input)) throw Error('Invalid URL settings')
  return policy
}

export function mixedPolicy(raw: object & { routeRules: unknown }): MixedPolicy {
  const { routeRules, profileLookup, profileWriter, ...base } = raw as Record<string, unknown>
  const policy = base.strategy === 'url' ? prefixPolicy(base) : validatedPolicy(base)
  const rules = validatedRules(routeRules, policy.locales)
  if (profileLookup === undefined && profileWriter === undefined)
    return { ...policy, routeRules: rules }
  if (policy.strategy !== 'profile' && !usesProfile(rules)) throw Error('Unused profile binding')
  const bindings = validatedPolicy({
    locales: policy.locales,
    defaultLocale: policy.defaultLocale,
    strategy: 'profile',
    profileLookup,
    profileWriter,
  })
  if (!bindings.profileLookup) throw Error('Invalid profile binding')
  return {
    ...policy,
    routeRules: rules,
    profileLookup: bindings.profileLookup,
    ...(bindings.profileWriter ? { profileWriter: bindings.profileWriter } : {}),
  }
}

function checkApp(root: string, app: string) {
  const queue = [app]
  let budget = 10000
  for (const dir of queue) {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (--budget < 0 || entry.isSymbolicLink())
        manual('Review linked files or incomplete scans manually.')
      const path = dir + '/' + entry.name
      if (entry.isDirectory()) {
        if (entry.name === '[locale]') manual('A locale directory already exists.')
        if (!entry.name.startsWith('_') && !entry.name.startsWith('.')) queue.push(path)
      } else if (
        path !== app + '/layout.tsx' &&
        /^(?:layout|template|loading|not-found|error|global-error|default|forbidden|unauthorized|opengraph-image|twitter-image|icon|apple-icon)\./.test(
          entry.name,
        )
      )
        manual('Review special App Router files before migrating ' + path + '.')
    }
  }
}

function movableFile(root: string, path: string) {
  const file = projectFile(root, path)
  const info = lstatSync(file)
  if (!info.isFile() || info.nlink !== 1 || info.size > 256 * 1024)
    manual('Review linked or large pages manually.')
  if ((info.mode & 0o7777) !== (0o666 & ~process.umask()))
    manual('Review nonstandard permissions on ' + path + ' before moving it.')
  return file
}

function pageContent(root: string, path: string) {
  const content = readFileSync(movableFile(root, path), 'utf8')
  if (
    !content.includes('export default') ||
    /['"`][.]{1,2}\/|\b(?:generateStaticParams|generateMetadata|metadata)\b|['"]use server['"]/.test(
      content,
    )
  )
    manual('Check imports, metadata and route exports in ' + path + ' before moving it.')
  return content
}

export function prepareMigration(root: string, report: ProjectReport, raw: unknown) {
  const policy =
    raw && typeof raw === 'object' && 'routeRules' in raw ? mixedPolicy(raw) : prefixPolicy(raw)
  const integration = integrationPlan(report, {
    ...policy,
    strategy:
      policy.strategy === 'profile' || ('routeRules' in policy && usesProfile(policy.routeRules))
        ? 'profile'
        : 'browser',
  })
  if (!canApply(report, integration.files))
    manual(
      'Automatic migration requires Next.js 16 App Router, next-intl 4 in dependencies, a supported server layout and a static Next.js configuration. For custom integrations, wrap the exported settings with withNextIntl and place NextIntlClientProvider around the existing body contents manually.',
    )
  const inventory = nextFramework.scanRoutes(root)
  if (policy.viewPaths) verifyViewPages(inventory, policy.viewPaths)
  const app = inventory.app
  if (!app || inventory.routingFiles?.length)
    manual('Keep existing proxy or middleware rules. Integrate language routing manually.')
  if (inventory.warnings.some((w) => !w.startsWith('Check Next.js settings')))
    manual('Resolve the route scan warnings before migrating.')
  checkApp(root, app)
  const routes = routePlan(inventory, policy)
  const pages = routes.filter((row) => row.action === 'prefix')
  if (
    !pages.length ||
    routes.some(
      (row) =>
        row.action === 'review' ||
        (row.action === 'prefix' && row.redirectWarning) ||
        (row.action === 'keep' &&
          !/^\/(api|webhooks?)(\/|$)/.test(row.current.slice(policy.basePath?.length ?? 0))),
    )
  )
    manual('Resolve route conflicts and review custom handlers before migration.')
  const prefix = app === 'src/app' ? 'src/' : ''
  const directory = prefix + 'shared/i18n'
  const layout = app + '/layout.tsx'
  if ('routeRules' in policy) {
    const files = mixedFiles(
      policy,
      integration.files,
      directory,
      prefix,
      pages.map((page) => page.current.slice(policy.basePath?.length ?? 0) || '/'),
      inventory.publicAssets ?? [],
    )
    const changes: Change[] = files.map((file) => ({
      path: file.path,
      from: file.before,
      to: file.content,
    }))
    return finalize(root, report, changes, inventory, files, [], policy)
  }
  movableFile(root, layout)
  const localized = app + '/[locale]'
  const files: MigrationReview['files'] = [
    {
      path: 'next.config.ts',
      content: urlConfig(directory, policy),
      ...(report.integration.configSource ? { before: report.integration.configSource } : {}),
    },
    {
      path: prefix + 'proxy.ts',
      content: proxySource(
        pages.map((page) => page.current.slice(policy.basePath?.length ?? 0) || '/'),
        inventory.publicAssets ?? [],
        policy,
      ),
    },
    { path: directory + '/routing.ts', content: routingSource(policy) },
    { path: directory + '/navigation.ts', content: navigationSource(policy) },
    { path: directory + '/request.ts', content: urlRequest(policy) },
    ...catalogFiles(directory, policy).map(({ path, content }) => ({ path, content })),
    ...previewFiles(directory, policy),
    { path: localized + '/layout.tsx', content: localeLayout(policy.livePreview) },
  ]
  const changes: Change[] = files.map((f) => ({ path: f.path, from: f.before, to: f.content }))
  const removals: Change[] = [
    { path: layout, from: report.integration.layoutSource, to: undefined },
  ]
  const moves = [{ from: layout, to: localized + '/layout.tsx' }]
  let bytes = 0
  for (const page of pages) {
    if (!safePage(page.file)) manual('Review non-standard page paths manually.')
    const source = pageContent(root, page.file)
    bytes += Buffer.byteLength(source)
    if (bytes > 475000)
      manual('The migration exceeds the recovery size limit. Move these pages manually.')
    changes.push({ path: page.destination, from: undefined, to: source })
    removals.push({ path: page.file, from: source, to: undefined })
    moves.push({ from: page.file, to: page.destination })
  }
  changes.push(...removals)
  return finalize(root, report, changes, inventory, files, moves, policy)
}

function finalize(
  root: string,
  report: ProjectReport,
  changes: Change[],
  inventory: ReturnType<typeof nextFramework.scanRoutes>,
  files: MigrationReview['files'],
  moves: MigrationReview['moves'],
  policy: PrefixSetup | MixedPolicy,
) {
  applyCustomFiles(
    root,
    report,
    changes,
    'routeRules' in policy ? 'mixed' : 'prefix',
    policy.livePreview,
  )
  const dirs = verifyDestinations(root, changes)
  if (Buffer.byteLength(JSON.stringify({ changes, dirs })) > 950000)
    manual('The migration exceeds the recovery size limit. Move these pages manually.')
  const previews = files.map((file) => {
    if (report.integration.customConfig && file.path === 'next.config.ts')
      return { ...file, summary: true, content: configSummary(file.content) }
    if (report.integration.customLayout && file.path.endsWith('/layout.tsx'))
      return {
        ...file,
        summary: true,
        content: layoutSummary('routeRules' in policy ? 'mixed' : 'prefix', policy.livePreview),
      }
    return file
  })
  return { changes, dirs, inventory, files: previews, moves, policy }
}

export function migrationReason(error: unknown) {
  return error instanceof ManualMigration || error instanceof UnsupportedLayout
    ? error.message
    : 'Cannot safely prepare this migration. Check settings, file types and destinations.'
}
