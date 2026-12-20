import { defineConfig } from '@playwright/test'
import screenshots from './screenshots.config'
import docs from './playwright.config'

export default defineConfig({
  ...screenshots,
  testMatch: 'context.help.ts',
  outputDir: '../../test-results/docs-help',
  webServer: [screenshots.webServer!, docs.webServer!].flat(),
  use: { ...screenshots.use, actionTimeout: 5000 },
})
