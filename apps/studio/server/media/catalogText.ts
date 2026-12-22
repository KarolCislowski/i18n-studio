import { CatalogError } from '@i18n-studio/adapter-json'
import { plainMediaText } from '../../src/features/media'

export type Lookup = (locale: string, key: string) => string | undefined
export function checkText(key: string | undefined, locales: string[], lookup?: Lookup) {
  function read() {
    if (!key) return
    const values = locales.map((code) => lookup?.(code, key))
    if (!plainMediaText(values))
      throw new CatalogError('Choose an existing plain text catalog key without variables or tags.')
    return JSON.stringify(values)
  }
  const before = read()
  return () => {
    if (before !== read()) throw new CatalogError('The linked catalog text changed. Review again.')
  }
}
