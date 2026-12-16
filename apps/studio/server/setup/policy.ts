import { validLaunch } from '../../src/features/setup-wizard/launch'
import { validRoutePath } from '../../src/features/setup-wizard/routeRules'
import { namespaceError } from '../../src/features/setup-wizard/catalogPlan'

export function featureSettings(features: unknown) {
  if (features === undefined) return {}
  if (
    !Array.isArray(features) ||
    !features.length ||
    !features.every((name) => typeof name === 'string') ||
    namespaceError(features)
  )
    throw Error('Invalid feature namespaces')
  return { features: features as string[] }
}

export function validatedPolicy(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).some(
      (key) =>
        ![
          'strategy',
          'defaultLocale',
          'locales',
          'profileLookup',
          'profileWriter',
          'features',
          'livePreview',
          'viewPaths',
          'launch',
        ].includes(key),
    ) ||
    ('livePreview' in input && input.livePreview !== true) ||
    !('strategy' in input) ||
    (input.strategy !== 'browser' && input.strategy !== 'profile') ||
    !('defaultLocale' in input) ||
    typeof input.defaultLocale !== 'string' ||
    !('locales' in input) ||
    !Array.isArray(input.locales)
  )
    throw Error('Invalid policy')
  const launch = 'launch' in input ? input.launch : undefined
  if (launch !== undefined && (!('livePreview' in input) || !validLaunch(launch)))
    throw Error('Invalid preview launch settings')
  const viewPaths = 'viewPaths' in input ? input.viewPaths : undefined
  if (
    viewPaths !== undefined &&
    (!('livePreview' in input) ||
      !Array.isArray(viewPaths) ||
      !viewPaths.length ||
      new Set(viewPaths).size !== viewPaths.length ||
      !viewPaths.every((path) => typeof path === 'string' && validRoutePath(path)))
  )
    throw Error('Invalid Studio views')
  const profileLookup = 'profileLookup' in input ? input.profileLookup : undefined
  if (
    profileLookup !== undefined &&
    (input.strategy !== 'profile' || typeof profileLookup !== 'string')
  )
    throw Error('Invalid profile lookup')
  const profileWriter = 'profileWriter' in input ? input.profileWriter : undefined
  if (profileWriter !== undefined && (!profileLookup || typeof profileWriter !== 'string'))
    throw Error('Invalid profile writer')
  const locales: string[] = input.locales
  if (
    ('livePreview' in input && locales.includes('profile')) ||
    !locales.length ||
    locales.length > 100 ||
    new Set(locales).size !== locales.length ||
    !locales.includes(input.defaultLocale) ||
    locales.some(
      (tag) =>
        typeof tag !== 'string' ||
        tag.length > 80 ||
        new Intl.Locale(tag).toString() !== tag ||
        /^(con|prn|aux|nul)$/i.test(tag),
    )
  )
    throw Error('Invalid languages')
  return {
    ...(profileLookup !== undefined ? { profileLookup } : {}),
    ...(profileWriter !== undefined ? { profileWriter } : {}),
    ...('livePreview' in input ? { livePreview: true as const } : {}),
    ...(launch ? { launch } : {}),
    ...(viewPaths ? { viewPaths: viewPaths as string[] } : {}),
    ...featureSettings('features' in input ? input.features : undefined),
    strategy: input.strategy,
    locales,
    defaultLocale: input.defaultLocale,
  } as const
}
