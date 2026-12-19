import { appOrigin, type Launch } from './launch'
import { matchRoute, type RouteRule } from './routeRules'
import { mount, publicPath, type UrlPolicy } from './urlPath'
import { catalogLoaders, featureDirectories, type CatalogPlan } from './catalogPlan'
import type { ProjectReport } from '../../../server/setup/analyze'

export function supportsLivePreview(project: ProjectReport) {
  return (
    project.studioDependency &&
    !project.studio &&
    !!(project.integration.layoutSource || project.integration.customLayout) &&
    (!project.integration.configs.length ||
      !!(project.integration.configSource || project.integration.customConfig))
  )
}

export type ViewPolicy = UrlPolicy & {
  launch?: Launch
  routeRules?: RouteRule[]
  viewPaths?: string[]
}

export function studioView(source: string, policy: ViewPolicy) {
  const rule = policy.routeRules && matchRoute(policy.routeRules, source)
  const localized = rule ? rule.strategy === 'url' : !!policy.prefix
  const path = localized
    ? publicPath(source, policy.defaultLocale, policy)
    : mount(source, policy.basePath)
  const name =
    source === '/'
      ? 'Home'
      : source
          .slice(1)
          .split('/')
          .map((part) => part.charAt(0).toUpperCase() + part.slice(1).replaceAll('-', ' '))
          .join(' / ')
  return { name, path }
}

export function studioSettings(directory: string, policy: CatalogPlan & ViewPolicy) {
  const views = (policy.viewPaths ?? ['/']).map((source) => studioView(source, policy))
  if (new Set(views.map((view) => view.path)).size !== views.length)
    throw Error('Duplicate Studio URLs')
  const { locales, features } = policy
  return {
    appOrigin: appOrigin(policy.launch),
    ...(policy.launch ? { studioPort: policy.launch.studioPort } : {}),
    messages: directory,
    ...(features ? { featureCatalogs: featureDirectories(directory, features) } : {}),
    languages: Object.fromEntries(
      [...locales, ...(policy.lifecycle?.drafts ?? [])].map((code) => [code, code]),
    ),
    views,
    groups: {},
  }
}

export function studioConfig(directory: string, policy: CatalogPlan & ViewPolicy) {
  return 'export default ' + JSON.stringify(studioSettings(directory, policy), null, 2) + '\n'
}

export const liveConfig = "import { studioRules } from 'dev-i18n-studio'\n"
export const liveOptions = '{ turbopack: { rules: studioRules() } }'
export const previewClient = `'use client'

import 'dev-i18n-studio/inspection.css'
export { Inspection } from 'dev-i18n-studio/client'
`

export function previewLayout(localized = false) {
  const directory = localized ? '../../shared/i18n' : '../shared/i18n'
  return `const inspection = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
    ? await (await import('${directory}/request')).preview(${localized ? 'locale' : ''})
    : null
  const Inspection = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
    ? (await import('${directory}/StudioPreview')).Inspection
    : null
  `
}
export const previewElement =
  '{Inspection && inspection?.origin ? <Inspection {...inspection} origin={inspection.origin} /> : null}'

export function previewLoader(localized = false, plan?: CatalogPlan) {
  const drafts = plan?.lifecycle?.drafts
  const extra = drafts?.length
    ? `  const previewCatalogs = { ...catalogs,
${catalogLoaders({ ...plan, locales: drafts })}
  }
`
    : ''
  const parameter = localized ? 'profileLocale: string' : ''
  return `export const preview = cache(async (${parameter}) => {
${localized ? '' : '  const profileLocale = await preference()\n'}  const { getStudioLanguage } = await import('dev-i18n-studio/next')
${extra}  const state = await getStudioLanguage(profileLocale, ${extra ? 'Object.keys(previewCatalogs)' : 'policy.locales'})
  const entries = await Promise.all(Object.entries(${extra ? 'previewCatalogs' : 'catalogs'}).map(async ([code, load]) =>
    [code, (await load()).default] as const
  ))
  return { ...state, profileLocale, catalogs: Object.fromEntries(entries) }
})
`
}

export const previewRequest = (plan: CatalogPlan) => `${previewLoader(false, plan)}
export default getRequestConfig(async () => {
  if (process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN) {
    const {locale, catalogs} = await preview()
    return {locale, messages: catalogs[locale]}
  }
  const locale = await preference()
`

export function routePreviewOverride(localized = false) {
  return `  if (process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN) {
    const state = await preview(${localized ? 'locale' : ''})
    const messages = state.catalogs[state.locale]
    if (!messages) throw Error('Missing Studio preview catalog for ' + state.locale)
    return {locale: state.locale, messages}
  }
`
}
