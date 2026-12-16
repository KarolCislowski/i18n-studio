import { getStudioLanguage } from 'dev-i18n-studio/next'
import { profile } from './profile'
export function getLanguage(frameLocale?: unknown) {
  return getStudioLanguage(profile.locale, ['sv', 'pl'] as const, frameLocale)
}
