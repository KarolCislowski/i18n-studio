import { getLocale } from 'next-intl/server'
import { localizedMedia } from './resolveMedia'

export async function getLocalizedMedia() {
  return localizedMedia(await getLocale())
}
