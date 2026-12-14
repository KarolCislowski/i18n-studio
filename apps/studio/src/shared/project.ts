import type { ClientConfig } from 'i18n-studio'
declare global {
  interface Window {
    __STUDIO_PROJECT__: ClientConfig
  }
}

export const project = window.__STUDIO_PROJECT__
