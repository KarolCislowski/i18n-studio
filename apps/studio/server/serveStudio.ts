import { languageManager } from './languageManager'
import { acceptLocalRequest } from './localRequest'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { studioAssets } from './assets.ts'
import { catalogApi } from './catalog.ts'
import { projectHtml, type resolveProject } from './project'

export async function serveStudio(root: string, project: ReturnType<typeof resolveProject>) {
  const { origin, directory, client, studioPort } = project
  const host = new URL(origin).hostname
  const locales = Object.keys(client.languages)
  const catalog = catalogApi(
    directory,
    origin,
    locales,
    root,
    client.richTextTags,
    project.featureCatalogs,
    undefined,
    languageManager(root, locales, undefined, {
      directory,
      featureCatalogs: project.featureCatalogs,
    }).handle,
    client.fallbacks,
  )
  const assets = studioAssets('index.html', (html) =>
    projectHtml(html, client, 'studio-project', directory),
  )
  const server = createServer((req, res) => {
    if (!acceptLocalRequest(req, res, { origin, appOrigin: client.appOrigin })) return
    if (req.url === '/api/catalog') {
      void catalog(req, res)
      return
    }
    assets(req, res)
  })
  server.listen(studioPort, host)
  try {
    await once(server, 'listening')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
      throw Error(
        'Studio port ' +
          studioPort +
          ' is in use. Free the port or change studioPort in i18n-studio.config.ts.',
      )
    throw error
  }
  return server
}
