import { defineConfig } from '@playwright/test'

const studio = 'http://localhost:4411'
const playground = 'http://localhost:3011'

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '**/*.e2e.ts',
  webServer: [
    {
      command: 'pnpm --filter @i18n-studio/studio exec vite --port 4411 --strictPort --bypass-lock',
      url: studio,
      env: { VITE_PLAYGROUND_ORIGIN: playground },
    },
    {
      command:
        'pnpm --filter @i18n-studio/playground-next exec next dev --hostname localhost --port 3011',
      url: playground + '/checkout',
      env: { I18N_STUDIO_ORIGIN: studio, I18N_E2E: '1' },
    },
  ],
  use: { baseURL: studio },
})
