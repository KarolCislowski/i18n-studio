import type { Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
export async function withStudio(
  page: Page,
  run: (cwd: string, manifest: string) => Promise<void>,
  languages: Record<string, string> = { en: 'English', pl: 'Polish', sv: 'Swedish' },
) {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-settings-'))
  const probe = createServer().listen(0, 'localhost')
  await once(probe, 'listening')
  const address = probe.address()
  if (!address || typeof address === 'string') throw Error('Missing port')
  await new Promise<void>((done) => probe.close(() => done()))
  mkdirSync(join(cwd, 'messages/media'), { recursive: true })
  const manifest = join(cwd, 'messages/media/manifest.json')
  writeFileSync(manifest, '{}')
  for (const code of Object.keys(languages))
    writeFileSync(join(cwd, 'messages/' + code + '.json'), '{}')
  writeFileSync(join(cwd, 'messages/media/fallbacks.json'), '{"pl":"en"}')
  writeFileSync(
    join(cwd, 'i18n-studio.config.ts'),
    'export default ' +
      JSON.stringify({
        messages: 'messages',
        languages,
        views: [{ path: '/', name: 'Store' }],
        groups: {},
        appOrigin: 'http://localhost:3011',
        studioPort: address.port,
      }),
  )
  const cli = spawn(
    process.execPath,
    [
      resolve('packages/cli/bin/dev-i18n-studio.mjs'),
      'dev',
      '--',
      process.execPath,
      '-e',
      'setInterval(()=>{},1000)',
    ],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(cli, 'exit')
  try {
    await once(cli.stdout, 'data')
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('http://localhost:' + address.port)
    await run(cwd, manifest)
  } finally {
    cli.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
}
