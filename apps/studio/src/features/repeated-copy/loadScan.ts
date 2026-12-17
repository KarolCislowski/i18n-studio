import type { CopyReport } from '../../../server/setup/copyReview'
import type { ScanProgress } from '../../../server/setup/scanSession'

export type Session = { token: string; revision: string }
export async function loadScan(
  session: Session | undefined,
  signal: AbortSignal,
  progress: (value: ScanProgress) => void,
): Promise<CopyReport> {
  const response = await fetch(session ? '/api/setup/scan' : '/api/catalog', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/x-ndjson',
      ...(session
        ? { 'X-Studio-Session': session.token, 'X-Studio-Revision': session.revision }
        : {}),
    },
    body: JSON.stringify(session ? {} : { operation: 'projectText', action: 'scan' }),
  })
  if (response.status === 412) throw Error('Setup changed. Reload this page.')
  if (!response.ok || !response.body) throw Error('Could not start the scan. Reload and try again.')
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  const items: CopyReport['items'] = []
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += value
      let end
      while ((end = buffer.indexOf('\n')) !== -1) {
        const event = JSON.parse(buffer.slice(0, end))
        buffer = buffer.slice(end + 1)
        if (event.error) throw Error(event.error)
        if (event.progress) progress(event.progress)
        if (event.page) items.push(...event.page)
        if (event.summary) {
          if (event.total !== items.length) throw Error('Missing results. Scan again.')
          return { ...event.summary, items }
        }
      }
    }
    throw Error('Incomplete scan. Try again.')
  } finally {
    await reader.cancel().catch(() => undefined)
  }
}
