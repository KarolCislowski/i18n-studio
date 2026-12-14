import {
  locales,
  readCatalog,
  setCatalogValue,
  validateTranslation,
  writeCatalog,
} from '../../../lib/catalog.js';

export async function PUT(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const { locale, key, value } = body ?? {};
  if (!locales.includes(locale)) {
    return Response.json({ error: 'Unsupported locale.' }, { status: 400 });
  }

  const validationError = validateTranslation(key, value);
  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  try {
    const catalog = await readCatalog(locale);
    setCatalogValue(catalog, key, value);
    await writeCatalog(locale, catalog);
  } catch {
    return Response.json({ error: 'Unable to save the translation.' }, { status: 500 });
  }

  return Response.json({ ok: true });
}
