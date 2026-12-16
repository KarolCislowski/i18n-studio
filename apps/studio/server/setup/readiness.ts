import { setTimeout as delay } from 'node:timers/promises'

export class LaunchError extends Error {}

export async function waitForView(url: string, signal: AbortSignal, request = fetch) {
  while (!signal.aborted) {
    const response = await request(url, { method: 'HEAD', redirect: 'manual', signal }).catch(
      () => null,
    )
    if (response) {
      if (response.status < 400) return
      throw new LaunchError(
        'The first preview page returned HTTP ' +
          response.status +
          '. Check the route and the setup terminal, then try again.',
      )
    }
    await delay(250, undefined, { signal }).catch(() => undefined)
  }
  throw new LaunchError(
    signal.reason?.name === 'TimeoutError'
      ? 'Next.js startup timed out. Check the setup terminal or run the command below for a longer startup.'
      : 'Next.js stopped before the preview was ready. Check the setup terminal for build errors or another dev server, then try again.',
  )
}
