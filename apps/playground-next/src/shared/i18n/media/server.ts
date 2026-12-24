import { getLocale } from 'next-intl/server'
import { localizedMedia } from './resolveMedia'

export async function getLocalizedMedia(market?: string) {
  return localizedMedia(await getLocale(), market)
}
