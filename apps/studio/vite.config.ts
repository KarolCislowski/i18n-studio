import { withHandbook } from './server/handbook.ts'
import { pages } from '../docs/src/features/handbook/catalog.ts'
import { version } from '../../packages/cli/package.json'
import { defineConfig } from 'vite'
import { catalogApi } from './server/catalog.ts'
import { projectHtml, resolveProject } from './server/project.ts'
import playground from '../playground-next/i18n-studio.config.ts'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../playground-next')
const project = resolveProject(root, playground)
export default defineConfig({
  define: {
    __STUDIO_VERSION__: JSON.stringify(version),
    __HANDBOOK__: JSON.stringify(
      pages.map(({ title, path, group, keywords }) => ({ title, path, group, keywords })),
    ),
  },
  build: {
    license: { fileName: 'THIRD-PARTY-NOTICES.md' },
    rolldownOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        setup: resolve(import.meta.dirname, 'setup.html'),
      },
    },
  },
  ssr: { noExternal: true, external: ['typescript'] },
  plugins: [
    {
      name: 'studio-catalog',
      apply: 'serve',
      configureServer(server) {
        const origin = process.env.I18N_STUDIO_ORIGIN
        if (origin)
          server.middlewares.use(
            '/api/catalog',
            catalogApi(
              project.directory,
              origin,
              Object.keys(project.client.languages),
              root,
              project.client.richTextTags,
              project.featureCatalogs,
              undefined,
              undefined,
              project.client.fallbacks,
              resolve(import.meta.dirname, '../../packages/cli/skills'),
            ),
          )
      },
      transformIndexHtml(html) {
        return projectHtml(withHandbook(html), project.client, 'studio-project', project.directory)
      },
    },
  ],
})
