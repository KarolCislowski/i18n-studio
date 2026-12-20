import { defineConfig } from '@playwright/test'
import { delimiter, resolve } from 'node:path'

export default defineConfig({
  testMatch: '**/*.capture.ts',
  workers: 1,
  updateSnapshots: 'none',
  snapshotPathTemplate: resolve('apps/docs/public/screenshots/{arg}{ext}'),
  outputDir: '../../test-results/docs-captures',
  webServer: {
    command:
      'cd ../.. && node tests/e2e/prepare-playground.mjs --docs && cd apps/playground-next/.next-e2e/docs && dev-i18n-studio dev -- next dev --hostname localhost --port 3013',
    url: 'http://localhost:3013/checkout',
    env: {
      I18N_E2E: '1',
      NEXT_TELEMETRY_DISABLED: '1',
      PATH: resolve('apps/playground-next/node_modules/.bin') + delimiter + process.env.PATH,
    },
  },
  use: {
    // Repaint rounded controls consistently instead of reusing partially updated tiles.
    launchOptions: { args: ['--disable-partial-raster', '--num-raster-threads=1'] },
    baseURL: 'http://localhost:4413',
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    viewport: { width: 1600, height: 1000 },
    deviceScaleFactor: 1,
  },
  expect: {
    timeout: 12000,
    toHaveScreenshot: { animations: 'disabled', caret: 'initial', threshold: 0, maxDiffPixels: 0 },
  },
})
