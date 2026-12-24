import { skillsCommand } from './skills'
import { resolve } from 'node:path'
import { mediaInit } from './mediaInit'
import { enabledWorkspaces } from './workspaces'
import { Console } from 'node:console'
import { serveStudio } from './serveStudio'
import { portIssue } from './previewPorts'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setupWizard } from './setup/index.ts'
import { loadProject, parseCommand } from './project.ts'

async function run() {
  const input = process.argv.slice(2)
  if (input[0] === 'skills') {
    process.exitCode = 2
    process.exitCode = skillsCommand(
      process.cwd(),
      resolve(import.meta.dirname, '../../skills'),
      input.slice(1),
    )
    return
  }
  if (input[0] === 'media') {
    if (input[1] !== 'init') globalThis.console = new Console(process.stderr)
    return mediaInit(process.cwd(), input.slice(1))
  }
  if (input[0] === 'init') return setupWizard(process.cwd(), input.slice(1))
  if (['check', 'scan', 'doctor', 'report', 'audit'].includes(input[0] ?? '')) {
    // Keep logs from the trusted configuration off the report stream.
    if (input[0] === 'report' || input[0] === 'audit')
      globalThis.console = new Console(process.stderr)
    process.exitCode = 2
    const { healthCommand } = await import('./health/commands')
    process.exitCode = await healthCommand(process.cwd(), input)
    return
  }
  const [command, ...args] = parseCommand(input)
  const project = await loadProject(process.cwd())
  const { origin, client } = project
  const host = new URL(origin).hostname
  if (command === 'next' && args[0] === 'dev' && args.includes('--port')) {
    const port = Number(new URL(client.appOrigin).port)
    if (args[args.indexOf('--port') + 1] === String(port)) {
      const issue = await portIssue('Next.js', port, host)
      if (issue) throw Error(issue)
    }
  }
  const server = await serveStudio(process.cwd(), project)
  console.log('i18n Studio running at ' + origin)
  const child = spawn(command, args, {
    stdio: 'inherit',
    env: {
      ...process.env,
      I18N_STUDIO_ORIGIN: origin,
      I18N_STUDIO_APP_PORT: new URL(client.appOrigin).port,
      I18N_STUDIO_WORKSPACES: JSON.stringify(enabledWorkspaces(process.cwd())),
    },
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
  process.exitCode ??= 1
})
