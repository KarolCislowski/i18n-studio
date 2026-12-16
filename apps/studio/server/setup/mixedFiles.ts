import { previewLoader, routePreviewOverride } from '../../src/features/setup-wizard/livePreview'
import { catalogLoaders } from '../../src/features/setup-wizard/catalogPlan'
import type { FileProposal } from '../../src/features/setup-wizard/integrationPlan'
import languageSwitch from '../../src/features/setup-wizard/languageSwitch.ts?raw'
import routeRules from '../../src/features/setup-wizard/routeRules.ts?raw'
import routePreferences from '../../src/features/setup-wizard/routePreferences.ts?raw'
import urlPath from '../../src/features/setup-wizard/urlPath.ts?raw'
import { mixedProxy } from './mixedProxy'
import { contextSource, visitSource, switchSource } from './mixedRuntime'
import type { MixedPolicy } from './mixedPolicy'
import { urlConfig } from './urlTemplates'
import type { MigrationReview } from './urlMigration'

export function mixedRequest(policy: MixedPolicy) {
  const preview = `async function preference() {
  return (await currentVisit()).locale
}

${previewLoader()}
`
  return `import { currentVisit } from './routeVisit'
import { getRequestConfig } from 'next-intl/server'
${policy.livePreview ? "import { cache } from 'react'\n" : ''}${policy.features || policy.livePreview ? "import { policy } from './routePolicy'\n" : ''}
const catalogs = {
${catalogLoaders(policy)}
}

${policy.livePreview ? preview : ''}export default getRequestConfig(async () => {
  const { locale } = await currentVisit()
${policy.livePreview ? routePreviewOverride() : ''}  const load = catalogs[locale as keyof typeof catalogs]
  return { locale, messages: (await load()).default }
})
`
}

export function policySource(policy: MixedPolicy) {
  return `import type { LanguagePolicy } from './resolveLanguage'
import type { RouteRule } from './routeRules'

export const policy: LanguagePolicy & {routeRules: RouteRule[];${policy.launch ? ' launch: {appPort:number;studioPort:number;script?:true};' : ''}${policy.livePreview ? ' livePreview: true; viewPaths?: string[];' : ''}${policy.features ? ' features: string[];' : ''} basePath?: string; siteDomain?: string; profileLookup?: string; profileWriter?: string} = ${JSON.stringify(policy, null, 2)}
`
}

export function mixedFiles(
  policy: MixedPolicy,
  base: FileProposal[],
  directory: string,
  prefix: string,
  pages: string[],
  assets: string[],
): MigrationReview['files'] {
  const files: MigrationReview['files'] = base.map((file) => {
    let content = file.content
    if (file.path === 'next.config.ts') content = urlConfig(directory, policy)
    if (file.path === directory + '/request.ts') content = mixedRequest(policy)
    if (file.path.endsWith('/layout.tsx'))
      content =
        "import { LanguageSwitcher } from '../shared/i18n/LanguageSwitcher'\n" +
        content.replace('<NextIntlClientProvider>', '<NextIntlClientProvider><LanguageSwitcher />')
    return {
      path: file.path,
      content,
      ...(file.before !== undefined ? { before: file.before } : {}),
    }
  })
  files.push({ path: prefix + 'proxy.ts', content: mixedProxy(pages, assets) })
  const modules = {
    'routePolicy.ts': policySource(policy),
    'routeContext.ts': contextSource(policy),
    'routeVisit.ts': visitSource,
    'LanguageSwitcher.tsx': switchSource,
    'routePreferences.ts': routePreferences,
    'languageSwitch.ts': languageSwitch,
    'urlPath.ts': urlPath,
    'routeRules.ts': routeRules,
  }
  for (const [name, content] of Object.entries(modules))
    files.push({ path: directory + '/' + name, content })
  return files
}
