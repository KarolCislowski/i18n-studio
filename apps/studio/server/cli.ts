import { portIssue } from './previewPorts'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { studioAssets } from './assets.ts'
import { setupWizard } from './setup/index.ts'
import { catalogApi } from './catalog.ts'
import { loadProject, parseCommand, projectHtml } from './project.ts'

async function run() {
  const input = process.argv.slice(2)
  if (input[0] === 'init') return setupWizard(process.cwd(), input.slice(1))
  const [command, ...args] = parseCommand(input)
  const project = await loadProject(process.cwd())
  const { origin, directory, client, studioPort } = project
  const host = new URL(origin).hostname
  if (command === 'next' && args[0] === 'dev' && args.includes('--port')) {
    const port = Number(new URL(client.appOrigin).port)
    if (args[args.indexOf('--port') + 1] === String(port)) {
      const issue = await portIssue('Next.js', port, host)
      if (issue) throw Error(issue)
    }
  }
  const catalog = catalogApi(
    directory,
    origin,
    Object.keys(client.languages),
    process.cwd(),
    client.richTextTags,
    project.featureCatalogs,
  )
  const assets = studioAssets('index.html', (html) => projectHtml(html, client))
  const server = createServer((req, res) => {
    if (req.url === '/api/catalog') {
      void catalog(req, res)
      return
    }
    assets(req, res)
  })
  server.listen(studioPort, host)
  try {
    await once(server, 'listening')
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EADDRINUSE')
      throw Error(
        'Studio port ' +
          studioPort +
          ' is in use. Free the port or change studioPort in i18n-studio.config.ts.',
      )
    throw error
  }
  console.log('i18n Studio running at ' + origin)
  const child = spawn(command, args, {
    stdio: 'inherit',
    env: { ...process.env, I18N_STUDIO_ORIGIN: origin },
  })
  function stop() {
    server.close()
    child.kill('SIGTERM')
  }
  process.once('SIGINT', stop)
  process.once('SIGTERM', stop)
  try {
    const [code, signal] = await once(child, 'exit')
    process.exitCode = code ?? (signal === 'SIGINT' || signal === 'SIGTERM' ? 0 : 1)
  } finally {
    process.off('SIGINT', stop)
    process.off('SIGTERM', stop)
    server.close()
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Could not start Studio.')
  process.exitCode = 1
})
