import fallbackSource from '../../shared/fallbacks.ts?raw'
import resolverSource from './resolveMedia.ts?raw'

// Include only the chain traversal from the translation runtime.
const chain = fallbackSource.slice(
  fallbackSource.indexOf('export function fallbackChain'),
  fallbackSource.indexOf('function mergeMessages'),
)
const resolver = resolverSource.replace(
  "import { fallbackChain } from '../../shared/fallbacks'",
  '',
)

export function mediaFiles(fallbacks: Readonly<Record<string, string>> = {}) {
  return {
    'manifest.json': '{}\n',
    'fallbacks.json': JSON.stringify(fallbacks, null, 2) + '\n',
    'resolveMedia.ts': `import manifest from './manifest.json'
import fallbacks from './fallbacks.json'

type Fallbacks = Readonly<Record<string, string>>
${chain}${resolver}
export type MediaKey = keyof typeof manifest

export function localizedMedia(locale: string) {
  const lookup = (key: MediaKey): string | undefined => {
    const result = resolveMedia(manifest, key, locale, fallbacks)
    return result.status === 'missing' ? undefined : result.src
  }
  return Object.assign(lookup, {details: (key: MediaKey) => resolveMediaDetails(manifest, key, locale, fallbacks)})
}
`,
    'client.ts': `'use client'

import { useLocale } from 'next-intl'
import { localizedMedia } from './resolveMedia'

export function useLocalizedMedia() {
  return localizedMedia(useLocale())
}
`,
    'server.ts': `import { getLocale } from 'next-intl/server'
import { localizedMedia } from './resolveMedia'

export async function getLocalizedMedia() {
  return localizedMedia(await getLocale())
}
`,
  }
}
