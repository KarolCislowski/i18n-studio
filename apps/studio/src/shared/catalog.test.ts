import { afterEach, expect, it, vi } from 'vitest'
import { listCatalog, requestEntry } from './catalog'

afterEach(() => {
  vi.unstubAllGlobals()
})

it.each([
  new Response(null, { status: 404 }),
  new Response('<html></html>', { headers: { 'Content-Type': 'text/html' } }),
])('explains how to restore a missing catalog endpoint', async (response) => {
  vi.stubGlobal('fetch', async () => response)
  await expect(listCatalog()).rejects.toThrow('pnpm dev:i18n')
})

it('preserves a specific error from a running catalog server', async () => {
  vi.stubGlobal('fetch', async () =>
    Response.json({ error: 'Unknown translation key.' }, { status: 400 }),
  )
  await expect(requestEntry('sv', 'missing')).rejects.toThrow('Unknown translation key.')
})
