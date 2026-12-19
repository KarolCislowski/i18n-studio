import { relative, sep } from 'node:path'
import { catalogConflict } from './setup/languageChecks'

export type CatalogLocations = { directory: string; featureCatalogs: Record<string, string> }
export function localCatalogs(root: string, locations: CatalogLocations) {
  return [locations.directory, ...Object.values(locations.featureCatalogs)].map((path) =>
    relative(root, path).split(sep).join('/'),
  )
}

export function languageGuide(
  root: string,
  code: string,
  directories: string[],
  options: { writer?: boolean; mixed?: boolean; routed?: boolean },
  conflict?: string,
) {
  const steps = new Set<string>()
  if (conflict) steps.add(conflict)
  const directory = directories[0]
  if (options.routed) {
    const rules = options.mixed ? 'routePolicy.ts' : 'routing.ts'
    steps.add(
      'Check /' +
        code +
        ' against existing pages, public assets and redirects. Review ' +
        directory +
        '/' +
        rules +
        ' and the proxy matcher before publishing URLs.',
    )
  }
  if (options.writer)
    steps.add(
      'Allow ' +
        code +
        ' in profile validation and storage. Check ' +
        directory +
        '/saveProfileLocale.ts and getProfileLocale.ts with a signed-in user.',
    )
  for (const path of directories) {
    const target = path + '/' + code + '.json'
    try {
      steps.add(
        catalogConflict(root, target) ??
          'Create ' + target + ' with an empty JSON object and fill its translations.',
      )
    } catch {
      steps.add(
        'Check the directory and file permissions for ' + target + ' before making changes.',
      )
    }
  }
  steps.add(
    'Register ' +
      code +
      ' in your request locale resolver and load its catalogs. Keep the existing default language.',
  )
  steps.add(
    'Add "' +
      code +
      '": "' +
      new Intl.DisplayNames('en', { type: 'language' }).of(code) +
      '" to languages in i18n-studio.config.ts. Restart Studio and Next.js and verify the preview.',
  )
  return { code, id: null, files: [], steps: [...steps] }
}
