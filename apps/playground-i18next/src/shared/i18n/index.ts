import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import shopSv from '../shop/sv.json'
import shopPl from '../shop/pl.json'
import commonSv from '../common/sv.json'
import commonPl from '../common/pl.json'

export const resources = {
  sv: { shop: shopSv, common: commonSv },
  pl: { shop: shopPl, common: commonPl },
}
const preference = 'nord.language'
function profile() {
  try {
    return localStorage.getItem(preference) === 'pl' ? 'pl' : 'sv'
  } catch {
    return 'sv'
  }
}
await i18n.use(initReactI18next).init({
  lng: profile(),
  defaultNS: 'shop',
  ns: ['shop', 'common'],
  fallbackLng: 'sv',
  resources,
  interpolation: { escapeValue: false },
})
export function choose(language: 'sv' | 'pl') {
  try {
    localStorage.setItem(preference, language)
  } catch {
    // The current tab can still change language.
  }
  void i18n.changeLanguage(language)
}
export { i18n }
