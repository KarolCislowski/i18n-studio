import { getStudioLanguage } from 'i18n-studio/next'
import { profile } from './profile'
export function getLanguage() {
  return getStudioLanguage(profile.locale, ['sv', 'pl'] as const)
}
