'use client'

import { useLocale } from 'next-intl'
import { localizedMedia } from './resolveMedia'

export function useLocalizedMedia(market?: string) {
  return localizedMedia(useLocale(), market)
}
