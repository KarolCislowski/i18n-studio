import { defineConfig } from 'vite'
import { catalogApi } from './server/catalog.ts'
import { projectHtml, resolveProject } from './server/project.ts'
import playground from '../playground-next/i18n-studio.config.ts'
import { resolve } from 'node:path'

const project = resolveProject(resolve(import.meta.dirname, '../playground-next'), playground)
export default defineConfig({
  ssr: { noExternal: true },
  plugins: [
    {
      name: 'studio-catalog',
      apply: 'serve',
      configureServer(server) {
        const origin = process.env.I18N_STUDIO_ORIGIN
        if (origin)
          server.middlewares.use(
            '/api/catalog',
            catalogApi(project.directory, origin, Object.keys(project.client.languages)),
          )
      },
      transformIndexHtml(html) {
        return projectHtml(html, project.client)
      },
    },
  ],
})
