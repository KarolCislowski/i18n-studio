import { defineConfig } from '@playwright/test'
export default defineConfig({
  testMatch: 'react.e2e.ts',
  webServer: [
    {
      command: 'pnpm dev:i18n:react',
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
