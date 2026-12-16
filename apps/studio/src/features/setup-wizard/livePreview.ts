import { featureDirectories, type CatalogPlan } from './catalogPlan'
import type { ProjectReport } from '../../../server/setup/analyze'

export function supportsLivePreview(project: ProjectReport) {
  return (
    project.studioDependency &&
    !project.studio &&
    !!project.integration.layoutSource &&
    (!project.integration.configs.length || !!project.integration.configSource)
  )
}

export function studioConfig(directory: string, policy: CatalogPlan) {
  const { locales, features } = policy
  return (
    'export default ' +
    JSON.stringify(
      {
        appOrigin: 'http://localhost:3000',
        messages: directory,
        ...(features ? { featureCatalogs: featureDirectories(directory, features) } : {}),
        languages: Object.fromEntries(locales.map((code) => [code, code])),
        views: [{ name: 'Home', path: '/' }],
        groups: {},
      },
      null,
      2,
    ) +
    '\n'
  )
}

export const liveConfig = "import { studioRules } from 'dev-i18n-studio'\n"
export const liveOptions = '{ turbopack: { rules: studioRules() } }'
export const previewClient = `'use client'

import 'dev-i18n-studio/inspection.css'
export { Inspection } from 'dev-i18n-studio/client'
`

export const previewLayout = `const inspection = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
    ? await (await import('../shared/i18n/request')).preview()
    : null
  const Inspection = process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN
    ? (await import('../shared/i18n/StudioPreview')).Inspection
    : null
  `
export const previewElement =
  '{Inspection && inspection?.origin ? <Inspection {...inspection} origin={inspection.origin} /> : null}'

export const previewRequest = `export const preview = cache(async () => {
  const profileLocale = await preference()
  const { getStudioLanguage } = await import('dev-i18n-studio/next')
  const state = await getStudioLanguage(profileLocale, policy.locales)
  const entries = await Promise.all(Object.entries(catalogs).map(async ([code, load]) =>
    [code, (await load()).default] as const
  ))
  return { ...state, profileLocale, catalogs: Object.fromEntries(entries) }
})

export default getRequestConfig(async () => {
  if (process.env.NODE_ENV === 'development' && process.env.I18N_STUDIO_ORIGIN) {
    const {locale, catalogs} = await preview()
    return {locale, messages: catalogs[locale]}
  }
  const locale = await preference()
`
