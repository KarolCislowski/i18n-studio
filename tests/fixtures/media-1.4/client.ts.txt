'use client'

import { useLocale } from 'next-intl'
import { localizedMedia } from './resolveMedia'

export function useLocalizedMedia() {
  return localizedMedia(useLocale())
}
