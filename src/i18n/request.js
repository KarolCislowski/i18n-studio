import { getRequestConfig } from 'next-intl/server';
import { routing } from './routing.js';
import { readCatalog } from '../lib/catalog.js';

export default getRequestConfig(async ({ requestLocale }) => {
  const requestedLocale = await requestLocale;
  const locale = routing.locales.includes(requestedLocale)
    ? requestedLocale
    : routing.defaultLocale;

  return {
    locale,
    messages: await readCatalog(locale),
  };
});
