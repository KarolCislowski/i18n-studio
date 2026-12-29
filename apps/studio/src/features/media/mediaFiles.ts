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

export function mediaFiles(
  fallbacks: Readonly<Record<string, string>> = {},
  runtime: 'use-intl' | 'next-intl' = 'next-intl',
) {
  return {
    'markets.json': '[]\n',
    'manifest.json': '{}\n',
    'fallbacks.json': JSON.stringify(fallbacks, null, 2) + '\n',
    'resolveMedia.ts': `import manifest from './manifest.json'
import fallbacks from './fallbacks.json'
import markets from './markets.json'

type Fallbacks = Readonly<Record<string, string>>
${chain}${resolver}
export type MediaKey = keyof typeof manifest

const marketIds = new Set(parseMarkets(markets).map(({ id }) => id))

export function localizedMedia(locale: string, market?: string) {
  const selected = market && marketIds.has(market) ? market : undefined
  const lookup = (key: MediaKey): string | undefined => {
    const result = resolveMedia(manifest, key, locale, fallbacks, selected)
    return result.status === 'missing' ? undefined : result.src
  }
  return Object.assign(lookup, {details: (key: MediaKey) => resolveMediaDetails(manifest, key, locale, fallbacks, selected)})
}
`,
    'client.ts': `'use client'

import { useLocale } from '${runtime}'
import { localizedMedia } from './resolveMedia'

export function useLocalizedMedia(market?: string) {
  return localizedMedia(useLocale(), market)
}
`,
    ...(runtime === 'use-intl'
      ? {}
      : {
          'server.ts': `import { getLocale } from 'next-intl/server'
import { localizedMedia } from './resolveMedia'

export async function getLocalizedMedia(market?: string) {
  return localizedMedia(await getLocale(), market)
}
`,
        }),
  }
}
