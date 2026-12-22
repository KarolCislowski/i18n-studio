import type { ClientConfig } from 'dev-i18n-studio'

const catalog = document.getElementById('catalog-project')
const data = (catalog ?? document.getElementById('studio-project'))?.textContent
if (!data) throw Error('Missing Studio project configuration.')
export const catalogOnly = Boolean(catalog)
export const project: ClientConfig & {
  nodeVersion: string
  activity?: { scope: string; views: string[] }
} = JSON.parse(data)
