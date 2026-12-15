import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { catalogApi } from './catalog.ts'
import { loadProject, parseCommand, projectHtml } from './project.ts'

async function run() {
  const [command, ...args] = parseCommand(process.argv.slice(2))
  const project = await loadProject(process.cwd())
  const { origin, directory, client, studioPort } = project
  const catalog = catalogApi(
    directory,
    origin,
    Object.keys(client.languages),
    process.cwd(),
    client.richTextTags,
  )
  const root = join(import.meta.dirname, '../studio')
  const index = projectHtml(readFileSync(join(root, 'index.html'), 'utf8'), client)
  const assets = new Map(
    readdirSync(join(root, 'assets')).map((name) => [
      '/assets/' + name,
      {
        mime: name.endsWith('.css') ? 'text/css' : 'text/javascript',
        content: readFileSync(join(root, 'assets', name)),
      },
    ]),
  )
  const server = createServer((req, res) => {
    if (req.url === '/api/catalog') {
      void catalog(req, res)
      return
    }
    const asset = assets.get(req.url ?? '')
    if (req.method !== 'GET' || (!asset && req.url !== '/')) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, {
      'Content-Type': (asset?.mime ?? 'text/html') + '; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    res.end(asset?.content ?? index)
  })
  server.listen(studioPort, new URL(origin).hostname)
  await once(server, 'listening')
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
