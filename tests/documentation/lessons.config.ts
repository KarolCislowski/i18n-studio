import { defineConfig } from '@playwright/test'
import screenshots from './screenshots.config'
export default defineConfig({
  ...screenshots,
  testMatch: '*.lesson.ts',
  timeout: 150000,
  outputDir: '../../test-results/docs-lessons',
  use: { ...screenshots.use, actionTimeout: 9000, viewport: { width: 1360, height: 900 } },
})
