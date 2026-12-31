import { ReactReviewError } from './reactPlan'
import { reviewBodyLimit, selectionSize } from '../reviewSize'
import { scanResponse } from './scanResponse'
import type { previewLauncher } from './launchPreview'
import { LaunchError } from './readiness'
import { checkPorts } from '../previewPorts'
import { setupBodyLimit } from '../../src/features/setup-wizard/setupRequest'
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
  preview: ReturnType<typeof previewLauncher>,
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
    const review = req.url === '/api/setup/review-copy'
    let body = ''
    let bytes = 0
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      bytes += Buffer.byteLength(chunk)
      if (
        review || req.url === '/api/setup/resource' || req.url === '/api/setup/media'
          ? bytes > reviewBodyLimit
          : body.length > setupBodyLimit
      ) {
        res.writeHead(413).end()
        return
      }
    }
    if (req.headers['x-studio-revision'] !== session.revision) {
      res.writeHead(412).end()
      return
    }
    if (req.url === '/api/setup/agents') {
      const result = session.agents(JSON.parse(body))
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
      return
    }
    if (review) {
      const input = JSON.parse(body)
      if (body.length - selectionSize(input) > setupBodyLimit) {
        res.writeHead(413).end()
        return
      }
      const result = session.reviewCopy(input)
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
      return
    }
    if (req.url === '/api/setup/launch') {
      try {
        const result = await preview.launch(session.preview(JSON.parse(body)))
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result))
      } catch (error) {
        const message =
          error instanceof LaunchError
            ? error.message
            : 'Cannot launch Studio. Reload setup, review the live preview files and check both ports.'
        res
          .writeHead(409, { 'Content-Type': 'application/json' })
          .end(JSON.stringify({ error: message }))
      }
      return
    }
    if (req.url === '/api/setup/scan') {
      await scanResponse(req, res, (options) => session.scan(options))
      return
    }
    const operations = new Map<string, () => unknown>([
      ['/api/setup/media', () => session.media(JSON.parse(body))],
      ['/api/setup/workspaces', () => session.workspaces(JSON.parse(body))],
      ['/api/setup/file-review', () => session.fileReview(JSON.parse(body))],
      ['/api/setup/resource', () => session.resource(JSON.parse(body))],
      ['/api/setup/existing', () => session.existing()],
      ['/api/setup/connect', () => session.connect(JSON.parse(body))],
      ['/api/setup/maintenance', () => session.maintenance(JSON.parse(body))],
      ['/api/setup/exclude-copy', () => session.excludeCopy(JSON.parse(body))],
      ['/api/setup/apply-copy', () => session.applyCopy(JSON.parse(body))],
      ['/api/setup/migration', () => session.migration(JSON.parse(body))],
      ['/api/setup/check-ports', () => checkPorts(JSON.parse(body))],
      ['/api/setup/react-review', () => session.reactReview(JSON.parse(body))],
      [
        '/api/setup/routes',
        () => {
          if (JSON.parse(body)?.framework !== 'react') return session.routes()
          const controller = new AbortController()
          res.once('close', () => controller.abort())
          return session.reactRoutes(controller.signal)
        },
      ],
    ])
    const handle = operations.get(req.url ?? '')
    if (handle) {
      const result = await handle()
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result ?? {}))
      return
    }
    if (req.url === '/api/setup/verify') {
      const verification = session.verification
      if (!verification) throw Error('Verification unavailable')
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          verification,
          ...session.connectionStatus,
        }),
      )
      return
    }
    if (req.url === '/api/setup/install') await session.install(JSON.parse(body))
    else if (req.url === '/api/setup/apply') session.apply(JSON.parse(body))
    else if (req.url === '/api/setup/refresh') session.refresh()
    else if (req.url === '/api/setup/restart' && JSON.parse(body)?.confirm === true)
      session.restart()
    else if (req.url === '/api/setup/keep' && JSON.parse(body)?.confirm === true) session.keep()
    else if (req.url === '/api/setup/undo') {
      await preview.stop()
      if (req.headers['x-studio-revision'] !== session.revision) throw Error('Setup changed')
      session.undo()
    } else throw Error('Invalid request')
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(
      JSON.stringify({
        report: session.report,
        ...session.connectionStatus,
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
        error:
          error instanceof CatalogError || error instanceof ReactReviewError
            ? error.message
            : undefined,
        installation: error instanceof InstallationFailure ? error.reason : undefined,
      }),
    )
  }
}
