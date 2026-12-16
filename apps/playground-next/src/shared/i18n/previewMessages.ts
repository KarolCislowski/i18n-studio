import { previewCatalog } from 'dev-i18n-studio/pseudo'
import pl from './pl.json'
import sv from './sv.json'

const catalogs = { sv, pl }
export function previewMessages(locale: keyof typeof catalogs, mode: unknown) {
  return previewCatalog(catalogs[locale], Object.values(catalogs), mode)
}
