import { afterEach, expect, it, vi } from 'vitest'
import { loadScan } from './loadScan'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stream(events: unknown[]) {
  const data = new TextEncoder().encode(
    events.map((event) => JSON.stringify(event) + '\n').join(''),
  )
  vi.stubGlobal(
    'fetch',
    async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            for (const byte of data) controller.enqueue(Uint8Array.of(byte))
            controller.close()
          },
        }),
      ),
  )
}

it('decodes progress and ordered pages split inside UTF-8 characters', async () => {
  const progress = vi.fn()
  stream([
    { progress: { scanned: 1, matches: 2 } },
    { page: [{ text: 'Wyślij' }] },
    { page: [{ text: 'Dalej' }] },
    { summary: { scanned: 1 }, total: 2 },
  ])
  const result = await loadScan(undefined, new AbortController().signal, progress)
  expect(progress).toHaveBeenCalledWith({ scanned: 1, matches: 2 })
  expect(result.items.map((item) => item.text)).toEqual(['Wyślij', 'Dalej'])
})

it.each([
  { events: [{ page: [{}] }], message: 'Incomplete scan' },
  { events: [{ page: [{}] }, { summary: {}, total: 2 }], message: 'Missing results' },
  { events: [{ page: [{}] }, { error: 'Scan interrupted' }], message: 'Scan interrupted' },
])('discards partial results on $message', async ({ events, message }) => {
  stream(events)
  await expect(loadScan(undefined, new AbortController().signal, vi.fn())).rejects.toThrow(message)
})
