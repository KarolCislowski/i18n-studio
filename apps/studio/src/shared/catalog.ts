export type Entry = { value: string; revision: string; token: string }

async function request(payload: unknown): Promise<unknown> {
  const response = await fetch('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (response.status === 404 || response.headers.get('content-type')?.includes('text/html')) {
    throw new Error('Catalog API unavailable. Restart Studio with pnpm dev:i18n, then retry.')
  }
  const data: unknown = await response.json().catch(() => {
    throw new Error(`Invalid catalog response (HTTP ${response.status}).`)
  })
  if (data && typeof data === 'object') {
    if ('error' in data && typeof data.error === 'string') throw new Error(data.error)
  }
  if (!response.ok) throw new Error('Catalog request failed.')
  return data
}

export async function requestEntry(
  locale: string,
  key: string,
  edit?: Entry,
  operation = 'edit',
): Promise<Entry> {
  const data = await request({ locale, key, operation, ...edit })
  if (
    data &&
    typeof data === 'object' &&
    'value' in data &&
    typeof data.value === 'string' &&
    'revision' in data &&
    typeof data.revision === 'string' &&
    'token' in data &&
    typeof data.token === 'string'
  ) {
    return { value: data.value, revision: data.revision, token: data.token }
  }
  throw new Error('Unexpected catalog response.')
}

export type CatalogRow = { key: string; values: Record<string, string> }
function isRow(row: unknown): row is CatalogRow {
  return (
    !!row &&
    typeof row === 'object' &&
    'key' in row &&
    typeof row.key === 'string' &&
    'values' in row &&
    !!row.values &&
    typeof row.values === 'object' &&
    !Array.isArray(row.values) &&
    Object.values(row.values).every((value) => typeof value === 'string')
  )
}
export async function listCatalog(): Promise<CatalogRow[]> {
  const data = await request({ operation: 'list' })
  if (!Array.isArray(data) || !data.every(isRow)) throw new Error('Invalid catalog response.')
  return data
}
export async function createMessage(locale: string, key: string, value: string) {
  const entry = await requestEntry(locale, key, undefined, 'create')
  return requestEntry(locale, key, { ...entry, value }, 'create')
}
