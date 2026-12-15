import { pseudoCatalog } from '@i18n-studio/core'
type Catalog = Record<string, unknown>
export function previewCatalog<T extends Catalog>(
  messages: T,
  catalogs: readonly Catalog[],
  mode: unknown,
): T {
  if (process.env.NODE_ENV !== 'development' || !process.env.I18N_STUDIO_ORIGIN) return messages
  return pseudoCatalog(messages, catalogs, mode)
}
