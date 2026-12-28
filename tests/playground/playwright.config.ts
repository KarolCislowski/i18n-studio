import { resolve, delimiter } from 'node:path'
import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: 'react.e2e.ts',
  webServer: [
    {
      command:
        'pnpm build:studio && node tests/playground/prepare.mjs && cd apps/playground-react/.next-e2e/site && dev-i18n-studio dev -- vite --host localhost --port 5173 --strictPort',
      env: {
        PATH: resolve('apps/playground-react/node_modules/.bin') + delimiter + process.env.PATH,
      },
      timeout: 120000,
      url: 'http://localhost:5173/shop',
      cwd: process.cwd(),
    },
    {
      command:
        'pnpm --filter @i18n-studio/playground-react exec vite preview --host localhost --port 4173 --strictPort',
      url: 'http://localhost:4173/shop',
      cwd: process.cwd(),
    },
  ],
  use: { baseURL: 'http://localhost:5173' },
})
