const family = new Set(['i18next', 'react-i18next', 'next-i18next'])

export function hasI18next(names: readonly string[]) {
  return names.some((name) => family.has(name))
}

export function i18nextStatus(
  libraries: readonly string[],
  dependencies?: Record<string, unknown>,
) {
  if (!hasI18next(libraries)) return null
  if (libraries.some((name) => !family.has(name))) return 'mixed'
  if (libraries.includes('next-i18next')) return 'next'
  if (!libraries.includes('react-i18next')) return 'missing-binding'
  if (!libraries.includes('i18next')) return 'missing-core'
  if (dependencies && libraries.some((name) => typeof dependencies[name] !== 'string'))
    return 'development-only'
  return 'paired'
}
