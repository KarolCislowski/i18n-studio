import { enabledWorkspaces } from '../workspaces'
import { spawn, type ChildProcess } from 'node:child_process'
import { statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { checkPorts } from '../previewPorts'
import { serveStudio } from '../serveStudio'
import type { setupChanges } from './changes'
import { LaunchError, waitForView } from './readiness'

type Project = ReturnType<ReturnType<typeof setupChanges>['preview']>

export function installedNext(root: string) {
  function localFile(name: string, path = 'package.json') {
    for (let dir = root; ; dir = dirname(dir)) {
      const file = join(dir, 'node_modules', name, path)
      if (statSync(file, { throwIfNoEntry: false })?.isFile()) return file
      if (dirname(dir) === dir)
        throw new LaunchError('Missing ' + name + '. Install project dependencies and try again.')
    }
  }
  const next = localFile('next', 'dist/bin/next')
  for (const name of [
    'typescript',
    '@types/react',
    '@types/node',
    'dev-i18n-studio',
    'next-intl',
    'react',
    'react-dom',
  ])
    localFile(name)
  return next
}

function terminate(child: ChildProcess) {
  function send(signal: NodeJS.Signals) {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null) return
    if (process.platform === 'win32') child.kill(signal)
    else {
      try {
        process.kill(-child.pid, signal)
      } catch {
        child.kill(signal)
      }
    }
  }
  send('SIGTERM')
  const timer = setTimeout(() => send('SIGKILL'), 2000)
  timer.unref()
  child.once('close', () => clearTimeout(timer))
}

async function start(root: string, project: Project, controller: AbortController) {
  const { client, origin, studioPort } = project
  const appPort = Number(new URL(client.appOrigin).port)
  const { issues } = await checkPorts({ appPort, studioPort })
  if (issues.length) throw new LaunchError(issues.join(' '))
  const next = installedNext(root)
  const server = await serveStudio(root, project)
  const { signal } = controller
  try {
    signal.throwIfAborted()
    const child = spawn(
      process.execPath,
      [next, 'dev', '--hostname', 'localhost', '--port', String(appPort)],
      {
        cwd: root,
        env: {
          ...process.env,
          I18N_STUDIO_ORIGIN: origin,
          I18N_STUDIO_APP_PORT: new URL(client.appOrigin).port,
          I18N_STUDIO_WORKSPACES: JSON.stringify(enabledWorkspaces(root)),
        },
        stdio: ['ignore', 'inherit', 'inherit'],
        detached: process.platform !== 'win32',
      },
    )
    const closed = new Promise<void>((resolve) => child.once('close', () => resolve()))
    child.once('error', () => controller.abort())
    child.once('exit', () => controller.abort())
    signal.addEventListener(
      'abort',
      () => {
        server.close()
        server.closeAllConnections()
        terminate(child)
      },
      { once: true },
    )
    try {
      await waitForView(
        client.appOrigin + client.views[0].path,
        AbortSignal.any([signal, AbortSignal.timeout(90000)]),
      )
    } catch (error) {
      controller.abort()
      await closed
      throw error
    }
    console.log('i18n Studio running at ' + origin)
    return { closed }
  } catch (error) {
    if (server.listening) server.close()
    throw error
  }
}

export function previewLauncher(root: string) {
  let active:
    | { project: Project; controller: AbortController; ready: Promise<{ closed: Promise<void> }> }
    | undefined
  return {
    async launch(project: Project) {
      if (active) {
        if (!isDeepStrictEqual(project, active.project))
          throw new LaunchError('Restart the setup terminal to use the new preview settings.')
      } else {
        const controller = new AbortController()
        const ready = start(root, project, controller)
        active = { project, controller, ready }
        const clear = () => {
          if (active?.controller === controller) active = undefined
        }
        void ready.then(({ closed }) => closed.then(clear), clear)
      }
      const current = active
      await current.ready
      if (current.controller.signal.aborted) throw new LaunchError('Preview stopped. Try again.')
      return { ready: true }
    },
    async stop() {
      const current = active
      if (!current) return
      current.controller.abort()
      await current.ready.then(
        ({ closed }) => closed,
        () => undefined,
      )
    },
  }
}
