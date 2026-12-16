import type { ClientConfig } from 'dev-i18n-studio'
declare global {
  interface Window {
    __STUDIO_PROJECT__: ClientConfig
  }
}

const data =
  typeof document !== 'undefined' && document.getElementById('catalog-project')?.textContent
export const catalogOnly = Boolean(data)
export const project: ClientConfig = data ? JSON.parse(data) : window.__STUDIO_PROJECT__
