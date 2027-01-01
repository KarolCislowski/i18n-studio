import { resolve, delimiter } from 'node:path'
import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: 'i18next.e2e.ts',
  webServer: [
    {
      command:
        'pnpm build:studio && node tests/playground/prepare.mjs i18next && cd apps/playground-i18next/.next-e2e/site && dev-i18n-studio dev -- vite --host localhost --port 5174 --strictPort',
      env: {
        PATH: resolve('apps/playground-i18next/node_modules/.bin') + delimiter + process.env.PATH,
      },
      timeout: 120000,
      url: 'http://localhost:5174',
      cwd: process.cwd(),
    },
    {
      command:
        'pnpm --filter @i18n-studio/playground-i18next exec vite preview --host localhost --port 4174 --strictPort',
      url: 'http://localhost:4174',
      cwd: process.cwd(),
    },
  ],
  use: { baseURL: 'http://localhost:5174' },
})
