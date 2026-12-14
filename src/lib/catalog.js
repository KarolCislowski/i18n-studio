import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { validateTranslation } from './message-validation.js';

export const locales = ['en', 'fr'];

const catalogsDirectory = path.join(process.cwd(), 'messages');
export { validateTranslation };

export async function readCatalog(locale) {
  if (!locales.includes(locale)) {
    throw new Error('Unsupported locale');
  }

  const content = await readFile(path.join(catalogsDirectory, `${locale}.json`), 'utf8');
  return JSON.parse(content);
}

export async function writeCatalog(locale, catalog) {
  if (!locales.includes(locale)) {
    throw new Error('Unsupported locale');
  }

  await writeFile(
    path.join(catalogsDirectory, `${locale}.json`),
    `${JSON.stringify(catalog, null, 2)}\n`,
    'utf8',
  );
}

export function setCatalogValue(catalog, key, value) {
  const parts = key.split('.');
  let branch = catalog.Catalog;

  for (const part of parts.slice(0, -1)) {
    if (!branch[part] || typeof branch[part] !== 'object') {
      branch[part] = {};
    }
    branch = branch[part];
  }

  branch[parts.at(-1)] = value;
}
