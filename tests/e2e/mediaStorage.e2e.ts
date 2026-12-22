import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { checkAccessibility } from './accessibility'

test('reviews a dropped upload, undoes both files and accepts keyboard input @a11y', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-media-settings-'))
  const probe = createServer().listen(0, 'localhost')
  await once(probe, 'listening')
  const address = probe.address()
  if (!address || typeof address === 'string') throw Error('Missing port')
  await new Promise<void>((done) => probe.close(() => done()))
  mkdirSync(join(cwd, 'messages/media'), { recursive: true })
  const manifest = join(cwd, 'messages/media/manifest.json')
  writeFileSync(manifest, '{}')
  writeFileSync(join(cwd, 'messages/en.json'), '{}')
  writeFileSync(
    join(cwd, 'i18n-studio.config.ts'),
    'export default ' +
      JSON.stringify({
        messages: 'messages',
        languages: { en: 'English' },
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
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Settings').click()
    await expect(button('Media')).toBeVisible({ timeout: 3000 })
    await button('Media').press('Enter')
    await page.getByLabel('Media key').fill('tour.track')
    await page
      .getByLabel('Choose file')
      .setInputFiles({ name: 'empty.png', mimeType: 'image/png', buffer: Buffer.alloc(0) })
    await expect(page.getByRole('alert')).toContainText('nonempty')
    await button('Shared packages').click()
    await button('Media').click()
    await expect(page.getByLabel('Media key')).toHaveValue('tour.track')
    await page.getByLabel('Media type').selectOption('subtitles')
    await page.getByLabel('Media language').selectOption('en')
    const track = 'WEBVTT\n\n00:00.000 --> 00:01.000\nWelcome\n'
    const dataTransfer = await page.evaluateHandle((text) => {
      const data = new DataTransfer()
      data.items.add(new File([text], 'intro.vtt', { type: 'text/vtt' }))
      return data
    }, track)
    await page.getByText('Drop a file here').dispatchEvent('drop', { dataTransfer })
    await button('Preview changes').click()
    await expect(page.getByText('/media/en/intro.vtt', { exact: true })).toBeVisible()
    const file = join(cwd, 'public/media/en/intro.vtt')
    expect(existsSync(file)).toBe(false)
    await button('Review files').click()
    await expect(page.getByText(/Binary media ·/)).toBeVisible()
    await page.getByLabel('Changed file').selectOption({ index: 1 })
    await expect(page.locator('.file-diff')).toContainText('tour.track')
    await checkAccessibility(page, 'Media preview in dark mode')
    await button('Apply changes').click()
    await expect(page.getByText('Media saved.')).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(track)
    await button('Close settings').click()
    await button('File history').click()
    await page.getByLabel('Applied change').selectOption({ index: 1 })
    await button('Undo batch').click()
    await expect(page.getByText('Batch undone.')).toBeVisible()
    expect(existsSync(file)).toBe(false)
    expect(readFileSync(manifest, 'utf8')).toBe('{}')
    await page.keyboard.press('Escape')
    await page.emulateMedia({ colorScheme: 'light' })
    await button('Settings').click()
    await button('Media').click()
    await page.getByLabel('Media key').fill('shop.hero')
    await page
      .getByLabel('Choose file')
      .setInputFiles({ name: 'wrong.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
    await button('Preview changes').press('Enter')
    await expect(page.getByRole('alert')).toContainText('file type')
    await button('Remove file').click()
    await page.getByLabel('Public path or HTTPS URL').fill('https://cdn.example.org/hero.png')
    await button('Preview changes').press('Enter')
    await expect(button('Apply changes')).toBeVisible()
    await checkAccessibility(page, 'Media preview in light mode')
    await button('Apply changes').press('Enter')
    await expect(page.getByText('Media saved.')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8'))['shop.hero'].shared).toBe(
      'https://cdn.example.org/hero.png',
    )
  } finally {
    cli.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})
