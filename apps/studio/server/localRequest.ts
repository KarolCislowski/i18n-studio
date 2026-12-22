import type { IncomingMessage, ServerResponse } from 'node:http'

type Preview = { origin: string; appOrigin: string }

export function acceptLocalRequest(req: IncomingMessage, res: ServerResponse, preview?: Preview) {
  const port = req.socket.localPort
  const host = req.headers.host
  const allowed = preview
    ? host === new URL(preview.origin).host
    : host === '127.0.0.1:' + port || host === 'localhost:' + port
  if (!allowed) {
    res.writeHead(403).end()
    return false
  }
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "media-src 'self' blob:",
      "script-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "object-src 'none'",
      "form-action 'none'",
      'frame-src ' + (preview?.appOrigin ?? "'none'"),
    ].join('; '),
  )
  res.setHeader('Referrer-Policy', 'same-origin')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  return true
}
