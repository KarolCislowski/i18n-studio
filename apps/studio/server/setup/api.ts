import type { IncomingMessage, ServerResponse } from 'node:http'
import type { setupChanges } from './changes'

export async function setupApi(
  req: IncomingMessage,
  res: ServerResponse,
  session: ReturnType<typeof setupChanges>,
  token: string,
) {
  res.setHeader('Cache-Control', 'no-store')
  if (
    req.method !== 'POST' ||
    req.headers.origin !== 'http://' + req.headers.host ||
    req.headers['x-studio-session'] !== token ||
    req.headers['content-type'] !== 'application/json'
  ) {
    res.writeHead(403).end()
    return
  }
  try {
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 16384) {
        res.writeHead(413).end()
        return
      }
    }
    if (req.url === '/api/setup/apply') session.apply(JSON.parse(body))
    else session.undo()
    res.writeHead(204).end()
  } catch {
    res.writeHead(409).end()
  }
}
