export type CatalogPlan = {
  lifecycle?:
    { drafts: string[]; archived: string[]; fallbacks?: Record<string, string> } | undefined
  locales: readonly string[]
  features?: readonly string[]
}

export function namespaceError(names: readonly string[]) {
  if (names.length > 32) return 'Choose up to 32 feature namespaces.'
  if (
    names.some(
      (name) =>
        !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(name) ||
        /^(con|prn|aux|nul|com[1-9]|lpt[1-9]|constructor|prototype)$/i.test(name),
    )
  )
    return 'Use a non-reserved feature name starting with a letter, followed by letters, digits, hyphens or underscores (64 characters maximum).'
  if (new Set(names.map((name) => name.toLowerCase())).size !== names.length)
    return 'Use unique feature namespaces, ignoring case.'
  return ''
}

export function featureDirectories(
  shared: string,
  features: readonly string[] = [],
): Record<string, string> {
  const prefix = shared.startsWith('src/') ? 'src/' : ''
  return Object.fromEntries(features.map((name) => [name, prefix + 'features/' + name + '/i18n']))
}

export function catalogFiles(shared: string, plan: CatalogPlan) {
  return [shared, ...Object.values(featureDirectories(shared, plan.features))].flatMap(
    (directory) =>
      plan.locales.map((locale) => ({
        path: directory + '/' + locale + '.json',
        action: 'Create' as const,
        content: '{}\n',
      })),
  )
}

export function catalogLoaders({ locales, features }: CatalogPlan) {
  return locales
    .map((locale) => {
      const shared = "import('./" + locale + ".json')"
      if (!features) return "  '" + locale + "': () => " + shared + ','
      const imports = [
        shared,
        ...features.map((name) => "import('../../features/" + name + '/i18n/' + locale + ".json')"),
      ]
      const entries = features.map((name, i) => "      '" + name + "': feature" + i + '.default,')
      return `  '${locale}': async () => {
    const [shared, ${features.map((_, i) => 'feature' + i).join(', ')}] = await Promise.all([
      ${imports.join(',\n      ')}
    ])
    for (const name of policy.features) {
      if (Object.prototype.hasOwnProperty.call(shared.default, name))
        throw Error('Reserved feature namespace in shared catalog: ' + name)
    }
    return { default: {
      ...shared.default,
${entries.join('\n')}
    } }
  },`
    })
    .join('\n')
}
