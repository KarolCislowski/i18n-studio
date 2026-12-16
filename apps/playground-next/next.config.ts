import { studioRules } from 'dev-i18n-studio'
import type { NextConfig } from 'next'

// Use the TypeScript 6 API so type checks also work when child process output is restricted.
export default {
  ...(process.env.I18N_STUDIO_ORIGIN ? { devIndicators: false } : {}),
  turbopack: { rules: studioRules() },
  distDir: process.env.I18N_E2E ? '.next-e2e' : '.next',
  experimental: { useTypeScriptCli: false },
} satisfies NextConfig
