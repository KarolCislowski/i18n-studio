export type Entry = { value: string; revision: string; token: string }

export async function requestEntry(locale: string, key: string, edit?: Entry): Promise<Entry> {
  const response = await fetch('/api/catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ locale, key, ...edit }),
  })
  const data: unknown = await response.json()
  if (data && typeof data === 'object') {
    if ('error' in data && typeof data.error === 'string') throw new Error(data.error)
    if (
      response.ok &&
      'value' in data &&
      typeof data.value === 'string' &&
      'revision' in data &&
      typeof data.revision === 'string' &&
      'token' in data &&
      typeof data.token === 'string'
    ) {
      return { value: data.value, revision: data.revision, token: data.token }
    }
  }
  throw new Error('Unexpected catalog response.')
}
