import { CatalogError } from '@i18n-studio/adapter-json'
export function nativeTokens(value: string) {
  const pattern = /\{\{[^{}]+\}\}/g
  if (/\{\{|\}\}/.test(value.replace(pattern, '')))
    throw new CatalogError('Check the interpolation braces.')
  return (value.match(pattern) ?? []).sort()
}
