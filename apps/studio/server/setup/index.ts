import { acceptLocalRequest } from '../localRequest'
import { previewLauncher } from './launchPreview'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { studioAssets } from '../assets.ts'
import { setupOptions } from './options.ts'
import { setupChanges } from './changes.ts'
import { setupStudio } from './studio'
import { setupApi } from './api.ts'
import { randomUUID } from 'node:crypto'

function launchBrowser(url: string) {
  const command =
    process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'explorer.exe'
        : 'xdg-open'
  const browser = spawn(command, [url], { stdio: 'ignore' })
  browser.on('error', () => console.error('Open the setup URL above in your browser.'))
  browser.unref()
}

export async function setupWizard(root: string, args: string[]) {
  const { port, open } = setupOptions(args)
  const session = setupChanges(root)
  const preview = previewLauncher(root)
  const studio = setupStudio(root, session)
  const token = randomUUID()
  const assets = studioAssets('setup.html', (html) =>
    html.replace(
      '</head>',
      () =>
        '<script type="application/json" id="project-report">' +
        JSON.stringify({
          ...session.report,
          token,
          applied: session.applied,
          ...session.connectionStatus,
          verification: session.verification,
          packageRecovery: session.packageRecovery,
          interrupted: session.interrupted,
          paths: session.paths,
          revision: session.revision,
        }).replaceAll('<', '\\u003c') +
        '</script></head>',
    ),
  )
  const server = createServer((req, res) => {
    if (!acceptLocalRequest(req, res)) return
    if (
      req.url === '/api/setup/agents' ||
      req.url === '/api/setup/media' ||
      req.url === '/api/setup/workspaces' ||
      req.url === '/api/setup/launch' ||
      req.url === '/api/setup/existing' ||
      req.url === '/api/setup/resource' ||
      req.url === '/api/setup/connect' ||
      req.url === '/api/setup/maintenance' ||
      req.url === '/api/setup/exclude-copy' ||
      req.url === '/api/setup/scan' ||
      req.url === '/api/setup/file-review' ||
      req.url === '/api/setup/review-copy' ||
      req.url === '/api/setup/apply-copy' ||
      req.url === '/api/setup/check-ports' ||
      req.url === '/api/setup/react-review' ||
      req.url === '/api/setup/routes' ||
      req.url === '/api/setup/migration' ||
      req.url === '/api/setup/verify' ||
      req.url === '/api/setup/apply' ||
      req.url === '/api/setup/install' ||
      req.url === '/api/setup/refresh' ||
      req.url === '/api/setup/restart' ||
      req.url === '/api/setup/undo' ||
      req.url === '/api/setup/keep'
    ) {
      void setupApi(req, res, session, token, preview)
      return
    }
    if (req.url === '/studio' || req.url === '/api/catalog') {
      studio(req, res)
      return
    }
    assets(req, res)
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Cannot start the setup wizard.')
  const url = 'http://127.0.0.1:' + address.port
  console.log('i18n Studio setup running at ' + url)
  if (open && process.stdout.isTTY) launchBrowser(url)
  const stop = () => {
    server.close()
    void preview.stop()
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
}
