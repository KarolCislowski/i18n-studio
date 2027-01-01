export const initializerPaths = [
  'src/i18n.ts',
  'src/i18next.ts',
  'src/i18n/index.ts',
  'src/shared/i18n/index.ts',
]
export const nativePackages = { i18next: 25, 'react-i18next': 16 }

export function declaredNative(dependencies: unknown) {
  if (!dependencies || typeof dependencies !== 'object') return false
  return Object.entries(nativePackages).every(([name, major]) => {
    const version = Reflect.get(dependencies, name)
    return (
      typeof version === 'string' &&
      /^[~^]?\d+(?:\.\d+){0,2}$/.test(version) &&
      version.replace(/^[~^]/, '').split('.')[0] === String(major)
    )
  })
}
