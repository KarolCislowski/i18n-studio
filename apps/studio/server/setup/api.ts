import { CatalogError } from '@i18n-studio/adapter-json'
import { InstallationFailure } from './install'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { RecoveryConflict } from './fileChanges'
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
    if (req.headers['x-studio-revision'] !== session.revision) {
      res.writeHead(412).end()
      return
    }
    if (
      req.url === '/api/setup/scan' ||
      req.url === '/api/setup/review-copy' ||
      req.url === '/api/setup/apply-copy'
    ) {
      const input = JSON.parse(body)
      const result =
        req.url === '/api/setup/scan'
          ? await session.scan()
          : req.url === '/api/setup/review-copy'
            ? session.reviewCopy(input)
            : session.applyCopy(input)
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result ?? {}))
      return
    }
    if (req.url === '/api/setup/migration') {
      const preview = session.migration(JSON.parse(body))
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(preview))
      return
    }
    if (req.url === '/api/setup/routes') {
      const inventory = session.routes()
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(inventory))
      return
    }
    if (req.url === '/api/setup/verify') {
      const verification = session.verification
      if (!verification) throw Error('Verification unavailable')
      res
        .writeHead(200, { 'Content-Type': 'application/json' })
        .end(JSON.stringify({ verification, configured: !!session.configured }))
      return
    }
    if (req.url === '/api/setup/install') await session.install(JSON.parse(body))
    else if (req.url === '/api/setup/apply') session.apply(JSON.parse(body))
    else if (req.url === '/api/setup/refresh') session.refresh()
    else if (req.url === '/api/setup/keep' && JSON.parse(body)?.confirm === true) session.keep()
    else if (req.url === '/api/setup/undo') session.undo()
    else throw Error('Invalid request')
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(
      JSON.stringify({
        report: session.report,
        configured: !!session.configured,
        verification: session.verification,
        paths: session.paths,
        revision: session.revision,
      }),
    )
  } catch (error) {
    const conflict = error instanceof RecoveryConflict ? error.path : undefined
    res.writeHead(409, { 'Content-Type': 'application/json' }).end(
      JSON.stringify({
        conflict,
        error: error instanceof CatalogError ? error.message : undefined,
        installation: error instanceof InstallationFailure ? error.reason : undefined,
      }),
    )
  }
}
