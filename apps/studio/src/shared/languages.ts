import { project } from './project'
export const languages = project.languages
export const locales = Object.keys(languages)
export function languageName(locale: string) {
  return languages[locale] ?? locale
}
