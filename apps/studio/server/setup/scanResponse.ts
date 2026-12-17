import { once } from 'node:events'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { CatalogError } from '@i18n-studio/adapter-json'
import type { CopyReport } from './copyReview'
import type { ScanOptions } from './scanSession'

export async function scanResponse(
  req: IncomingMessage,
  res: ServerResponse,
  run: (options: ScanOptions) => Promise<CopyReport>,
) {
  const controller = new AbortController()
  const { signal } = controller
  res.once('close', () => controller.abort())
  if (res.destroyed) return
  res.setHeader('Cache-Control', 'no-store')
  if (req.headers.accept !== 'application/x-ndjson') {
    const result = await run({ signal })
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
    return
  }
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson' })
  const line = (event: unknown) => JSON.stringify(event) + '\n'
  try {
    const { items, ...summary } = await run({
      signal,
      progress: (progress) => {
        if (!res.writableNeedDrain) res.write(line({ progress }))
      },
      page: async (page, deliverySignal) => {
        if (!res.write(line({ page }))) await once(res, 'drain', { signal: deliverySignal })
      },
    })
    res.end(line({ summary, total: items.length }))
  } catch (e) {
    if (!signal.aborted)
      res.end(
        line({
          error:
            e instanceof CatalogError
              ? e.message
              : 'Scan interrupted. Check the project and try again.',
        }),
      )
  }
}
