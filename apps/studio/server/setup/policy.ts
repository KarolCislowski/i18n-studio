export function validatedPolicy(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).some(
      (key) =>
        !['strategy', 'defaultLocale', 'locales', 'profileLookup', 'profileWriter'].includes(key),
    ) ||
    !('strategy' in input) ||
    (input.strategy !== 'browser' && input.strategy !== 'profile') ||
    !('defaultLocale' in input) ||
    typeof input.defaultLocale !== 'string' ||
    !('locales' in input) ||
    !Array.isArray(input.locales)
  )
    throw Error('Invalid policy')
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
    strategy: input.strategy,
    locales,
    defaultLocale: input.defaultLocale,
  } as const
}
