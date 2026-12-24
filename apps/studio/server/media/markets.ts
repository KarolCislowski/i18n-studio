import { CatalogError } from '@i18n-studio/adapter-json'
import {
  parseMarkets,
  type MediaManifest,
  type MediaMarket,
  type MediaEntry,
} from '../../src/features/media'
import { formatted, read } from './selection'
import { helperCheck } from './upgrade'

export function registry(root: string, folder: string) {
  const path = folder + '/markets.json'
  const from = read(root, path)
  if (from === undefined) return
  try {
    const check = helperCheck(root, folder)
    const markets = parseMarkets(JSON.parse(from))
    return {
      path,
      from,
      markets,
      verify() {
        try {
          check()
        } catch {
          throw new CatalogError('Media helpers or markets changed. Reload and review again.')
        }
      },
    }
  } catch {
    throw new CatalogError(
      'Check media/markets.json and the generated media helpers before editing markets.',
    )
  }
}
export function editMarkets(
  input: Record<string, unknown>,
  markets: MediaMarket[],
  manifest: MediaManifest,
) {
  const { id, name, action } = input
  if (typeof id !== 'string') throw new CatalogError('Enter a market ID.')
  const current = markets.find((item) => item.id === id)
  if (action !== 'add' && !current) throw new CatalogError('Select a registered market.')
  let result
  switch (action) {
    case 'add':
      result = [...markets, { id, name }]
      break
    case 'rename':
      if (current?.name === name) throw new CatalogError('Enter a different display name.')
      result = markets.map((item) => (item.id === id ? { id, name } : item))
      break
    case 'remove': {
      const used = Object.keys(manifest).find((key) =>
        Object.hasOwn(manifest[key]?.markets ?? {}, id),
      )
      if (used) throw new CatalogError('Remove the market override from ' + used + ' first.')
      result = markets.filter((item) => item.id !== id)
      break
    }
    default:
      throw new CatalogError('Choose a market action.')
  }
  try {
    return formatted(parseMarkets(result))
  } catch {
    throw new CatalogError(
      'Use a unique lowercase market ID and a display name up to 100 characters.',
    )
  }
}

export function scopedSources(
  previous: MediaEntry | undefined,
  market: string | undefined,
  required: boolean,
  sources?: { shared: string } | { variants: Record<string, string> },
) {
  const global = market ? { shared: previous?.shared, variants: previous?.variants } : sources
  const markets = { ...previous?.markets }
  if (market) {
    if (sources) markets[market] = sources
    else {
      if (!Object.hasOwn(markets, market)) throw new CatalogError('Select an existing override.')
      delete markets[market]
    }
  }
  const any = Object.keys(markets).length > 0
  if (market && !previous?.shared && !previous?.variants && (!required || !any))
    throw new CatalogError('Add a global source first or keep a required market source.')
  if (required && !any)
    throw new CatalogError('Turn off the required market policy before removing the last override.')
  return { ...global, ...(any && { markets, marketRequired: required || undefined }) }
}
