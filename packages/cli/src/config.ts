import { enableFrameLanguages } from './frameLanguage.js'
import type { NextConfig } from 'next'

export type StudioView = { name: string; path: string }
export type ClientConfig = {
  appOrigin: string
  languages: Record<string, string>
  fallbacks?: Record<string, string>
  views: [StudioView, ...StudioView[]]
  groups: Record<string, string[]>
  richTextTags?: Record<string, string[]>
}
export type StudioConfig = ClientConfig & {
  messages: string
  featureCatalogs?: Record<string, string>
  studioPort?: number
}
export function defineConfig(config: StudioConfig): StudioConfig {
  return config
}

type Rules = NonNullable<NonNullable<NextConfig['turbopack']>['rules']>

export function studioRules(): Rules {
  if (process.env.NODE_ENV !== 'development' || !process.env.I18N_STUDIO_ORIGIN) return {}
  enableFrameLanguages()
  return {
    '*.{tsx,jsx}': {
      condition: { all: ['development', { not: 'foreign' }] },
      // Invalidate cached Turbopack transforms when the source marker format changes.
      loaders: [
        {
          loader: 'dev-i18n-studio/loader',
          options: {
            root: process.cwd(),
            markerVersion: 8,
            workspaces: JSON.parse(process.env.I18N_STUDIO_WORKSPACES ?? '[]'),
          },
        },
      ],
    },
  }
}
export type { RegionalSettings } from './regional.js'
