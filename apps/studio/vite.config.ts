import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { catalogApi } from './server/catalog.ts'

export default defineConfig({
  plugins: [
    {
      name: 'studio-catalog',
      configureServer(server) {
        const origin = process.env.I18N_STUDIO_ORIGIN
        if (!origin) return
        const directory = resolve(
          server.config.root,
          '../playground-next',
          process.env.I18N_E2E ? '.next-e2e/site' : '',
          'src/shared/i18n',
        )
        server.middlewares.use('/api/catalog', catalogApi(directory, origin))
      },
    },
  ],
})
