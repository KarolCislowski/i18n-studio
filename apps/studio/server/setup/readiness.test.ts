import { waitForView } from './readiness'
import { installedNext } from './launchPreview'
import { it, expect, vi } from 'vitest'

it('waits for the first view and keeps redirects local', async () => {
  const request = vi
    .fn()
    .mockRejectedValueOnce(Error('starting'))
    .mockResolvedValue(new Response(null, { status: 307 }))
  await waitForView('http://localhost:3000/store/pl', new AbortController().signal, request)
  expect(request).toHaveBeenLastCalledWith(
    'http://localhost:3000/store/pl',
    expect.objectContaining({ method: 'HEAD', redirect: 'manual' }),
  )
  expect(request).toHaveBeenCalledTimes(2)
})
it('reports failed views, startup timeouts and early exits without leaking logs', async () => {
  const request = vi.fn().mockResolvedValue(new Response('private', { status: 500 }))
  await expect(
    waitForView('http://localhost:3000/', new AbortController().signal, request),
  ).rejects.toThrow('HTTP 500')
  await expect(
    waitForView(
      'http://localhost:3000/',
      AbortSignal.abort(new DOMException('private', 'TimeoutError')),
      request,
    ),
  ).rejects.toThrow('timed out')
  await expect(waitForView('http://localhost:3000/', AbortSignal.abort(), request)).rejects.toThrow(
    'terminal',
  )
})

it('checks local development dependencies before invoking Next.js', () => {
  expect(() => installedNext('/missing/consumer')).toThrow('Install project dependencies')
})
