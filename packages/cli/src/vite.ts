import { isAbsolute, relative, sep } from 'node:path'

export function studioVite(options: { i18next?: { defaultNS: string } } = {}) {
  const origin = process.env.I18N_STUDIO_ORIGIN
  if (
    !origin ||
    !/^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin) ||
    !URL.canParse(origin) ||
    new URL(origin).origin !== origin ||
    new URL(origin).port === '0'
  )
    return false
  let root = ''
  return {
    name: 'dev-i18n-studio',
    apply: 'serve' as const,
    enforce: 'pre' as const,
    config: () => ({ define: { 'import.meta.env.I18N_STUDIO_ORIGIN': JSON.stringify(origin) } }),
    configResolved(config: { root: string }) {
      root = config.root
    },
    async transform(source: string, id: string) {
      if (!root || !isAbsolute(id) || !/[.][jt]sx$/.test(id) || id.includes('?')) return
      const path = relative(root, id)
      if (
        isAbsolute(path) ||
        path.startsWith('..' + sep) ||
        path.split(sep).includes('node_modules')
      )
        return
      const { createBundler } = await import('./instrumentation.js')
      const code = createBundler(undefined, options.i18next).instrument(source, { root, path: id })
      if (code !== source) return { code, map: null }
    },
  }
}
