import { defineConfig } from '@playwright/test'
const baseURL = 'http://127.0.0.1:4412'
export default defineConfig({
  testMatch: '**/*.docs.ts',
  outputDir: '../../test-results/docs-site',
  webServer: {
    command: 'python3 -m http.server 4412 --bind 127.0.0.1 --directory ../../apps/docs/out',
    url: baseURL,
    stdout: 'ignore',
    stderr: 'ignore',
  },
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
  },
})
