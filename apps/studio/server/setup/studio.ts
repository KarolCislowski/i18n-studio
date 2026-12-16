import { languageName } from '../../src/features/setup-wizard/languages'
import type { RequestListener } from 'node:http'
import { catalogPaths } from './configuredCatalogs'
import type { ClientConfig } from 'i18n-studio'
import { studioAssets } from '../assets'
import { catalogApi } from '../catalog'
import type { setupChanges } from './changes'

export function setupStudio(
  root: string,
  session: ReturnType<typeof setupChanges>,
): RequestListener {
  const handlers = new Map<string, { id: string; api: RequestListener; page: RequestListener }>()
  return (req, res) => {
    const project = session.configured
    if (!project) {
      res.writeHead(404).end()
      return
    }
    const origin = 'http://' + req.headers.host
    const id = JSON.stringify([session.revision, project])
    let handler = handlers.get(origin)
    if (handler?.id !== id) {
      if (req.url !== '/studio' || req.method !== 'GET') {
        res.writeHead(404).end()
        return
      }
      const { locales } = project
      const paths = catalogPaths(root, project)
      const config: ClientConfig = {
        appOrigin: origin,
        groups: {},
        views: [{ name: 'Home', path: '/' }],
        languages: Object.fromEntries(locales.map((locale) => [locale, languageName(locale)])),
      }
      const page = studioAssets(
        'index.html',
        (html) =>
          html.replace(
            '</head>',
            () =>
              '<script id="catalog-project" type="application/json">' +
              JSON.stringify(config).replaceAll('<', '\\u003c') +
              '</script></head>',
          ),
        '/studio',
      )
      const api = catalogApi(paths.shared, origin, locales, root, {}, paths.features, {
        isCurrent: () => id === JSON.stringify([session.revision, session.configured]),
      })
      handler = { id, page, api }
      handlers.set(origin, handler)
    }
    if (req.url === '/studio') handler.page(req, res)
    else handler.api(req, res)
  }
}
