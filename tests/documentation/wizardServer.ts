import type { Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
export async function withWizard(
  page: Page,
  cwd: string,
  cli: string,
  run: () => Promise<void>,
  env: NodeJS.ProcessEnv = {},
) {
  const child = spawn(process.execPath, [cli, 'init', '--no-open'], {
    cwd,
    env: { ...process.env, ...env, NEXT_TELEMETRY_DISABLED: '1', HOME: cwd, USERPROFILE: cwd },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exit = once(child, 'exit')
  try {
    const [message] = await Promise.race([once(child.stdout, 'data'), exit])
    child.stdout.resume()
    const url = String(message).trim().split(' ').at(-1)
    if (!url?.startsWith('http://')) throw Error('Wizard did not report a local URL')
    await page.goto(url)
    await run()
  } finally {
    child.kill('SIGINT')
    await exit
  }
}
