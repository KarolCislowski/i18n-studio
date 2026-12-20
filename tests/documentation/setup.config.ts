import { defineConfig } from '@playwright/test'
import screenshots from './screenshots.config'

const { use, expect, snapshotPathTemplate } = screenshots
export default defineConfig({
  testMatch: 'setup.walkthrough.ts',
  workers: 1,
  timeout: 150000,
  updateSnapshots: 'none',
  snapshotPathTemplate: snapshotPathTemplate!,
  outputDir: '../../test-results/setup-captures',
  use: { ...use, actionTimeout: 6000 },
  expect: expect!,
})
