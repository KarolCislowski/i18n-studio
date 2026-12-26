import { resolve, delimiter } from 'node:path'
import { defineConfig } from '@playwright/test'

const studio = 'http://localhost:4411'
const playground = 'http://localhost:3011'

export default defineConfig({
  // Source edits and catalog writes trigger Fast Refresh in every open preview.
  workers: 1,
  testDir: 'tests/e2e',
  testMatch: '**/*.e2e.ts',
  webServer: {
    command:
      'node tests/e2e/prepare-playground.mjs && cd apps/playground-next/.next-e2e/site && dev-i18n-studio dev -- next dev --hostname localhost --port 3011',
    url: playground + '/checkout',
    env: {
      I18N_E2E: '1',
      PATH: resolve('apps/playground-next/node_modules/.bin') + delimiter + process.env.PATH,
    },
  },
  use: { baseURL: studio },
})
