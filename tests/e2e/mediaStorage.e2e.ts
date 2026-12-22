import { test, expect, type Page } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { checkAccessibility } from './accessibility'

async function withStudio(page: Page, run: (cwd: string, manifest: string) => Promise<void>) {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-media-settings-'))
  const probe = createServer().listen(0, 'localhost')
  await once(probe, 'listening')
  const address = probe.address()
  if (!address || typeof address === 'string') throw Error('Missing port')
  await new Promise<void>((done) => probe.close(() => done()))
  mkdirSync(join(cwd, 'messages/media'), { recursive: true })
  const manifest = join(cwd, 'messages/media/manifest.json')
  writeFileSync(manifest, '{}')
  for (const code of ['en', 'pl', 'sv'])
    writeFileSync(join(cwd, 'messages/' + code + '.json'), '{}')
  writeFileSync(join(cwd, 'messages/media/fallbacks.json'), '{"pl":"en"}')
  writeFileSync(
    join(cwd, 'i18n-studio.config.ts'),
    'export default ' +
      JSON.stringify({
        messages: 'messages',
        languages: { en: 'English', pl: 'Polish', sv: 'Swedish' },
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
test('reviews a dropped upload, undoes both files and accepts keyboard input @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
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
  })
})

test('browses and edits the Media Library without contacting remote hosts @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    const requests: string[] = []
    page.on('request', (req) => {
      if (req.url().includes('cdn.example.org')) requests.push(req.url())
    })
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    mkdirSync(join(cwd, 'public'))
    const image = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    )
    writeFileSync(join(cwd, 'public/hero.png'), image)
    await expect(button('Media Library')).toBeVisible({ timeout: 3000 })
    await button('Media Library').press('Enter')
    await expect(page.getByText('No media yet.')).toBeVisible()
    await button('Add media').click()
    await page.getByLabel('Media key').fill('home.hero')
    await page.getByLabel('Media language').selectOption('en')
    await page.getByLabel('Public path or HTTPS URL').fill('/hero.png')
    await button('Preview changes').click()
    await button('Apply changes').click()
    await expect(button('home.hero · pl · From en /hero.png')).toBeVisible()
    await expect(page.locator('canvas')).toBeVisible()
    const snapshot = JSON.parse(readFileSync(manifest, 'utf8'))
    writeFileSync(
      manifest,
      JSON.stringify({
        ...snapshot,
        'intro.movie': { type: 'video', shared: 'https://cdn.example.org/tour.mp4' },
      }),
    )
    await button('Reload media').click()
    await expect(
      button('intro.movie · All languages https://cdn.example.org/tour.mp4'),
    ).toBeVisible()
    await checkAccessibility(page, 'Media Library dark')
    await page.getByLabel('Search media').fill('tour.mp4')
    await expect(button('home.hero · en · Exact /hero.png')).toHaveCount(0)
    await page.getByLabel('Search media').clear()
    await page.getByLabel('Filter media type').selectOption('image')
    await expect(
      button('intro.movie · All languages https://cdn.example.org/tour.mp4'),
    ).toHaveCount(0)
    await page.getByLabel('Filter media type').selectOption('')
    await page.getByLabel('Filter language').selectOption('sv')
    await page.getByLabel('Filter coverage').selectOption('missing')
    await expect(
      button('intro.movie · All languages https://cdn.example.org/tour.mp4'),
    ).toHaveCount(0)
    await button('home.hero · sv · Missing Add source').press('Enter')
    await page
      .getByLabel('Choose file')
      .setInputFiles({ name: 'sv.png', mimeType: 'image/png', buffer: image })
    await button('Preview changes').click()
    await button('Apply changes').click()
    await expect(page.getByText('No matching media.')).toBeVisible()
    await button('Clear filters').click()
    await button('home.hero · en · Exact /hero.png').click()
    await page.getByLabel('Media language').selectOption('')
    await button('Preview changes').click()
    await expect(page.getByText(/replaces all language variants/)).toBeVisible()
    await button('Apply changes').click()
    await expect(button('home.hero · All languages /hero.png')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8'))['home.hero'].shared).toBe('/hero.png')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.setViewportSize({ width: 390, height: 780 })
    await checkAccessibility(page, 'Media Library light')
    await button('home.hero · All languages /hero.png').click()
    await page.getByLabel('Media language').selectOption('pl')
    await page.getByLabel('Public path or HTTPS URL').fill('/media/sv/sv.png')
    await button('Preview changes').click()
    await button('Apply changes').click()
    await expect(button('home.hero · pl · Exact /media/sv/sv.png')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8'))['home.hero'].variants.en).toBe('/hero.png')
    writeFileSync(manifest, 'bad json')
    await button('Reload media').click()
    await expect(page.getByRole('alert')).toContainText('Invalid media manifest')
    writeFileSync(
      manifest,
      JSON.stringify(
        Object.fromEntries(
          Array.from({ length: 11 }, (_, i) => [
            'film.' + i,
            { type: 'video', shared: '/demo.mp4' },
          ]),
        ),
      ),
    )
    await button('Reload media').click()
    await button('Next').click()
    await expect(button('film.10 · All languages /demo.mp4')).toBeVisible()
    await button('Previous').click()
    await expect(button('film.0 · All languages /demo.mp4')).toBeVisible()
    expect(requests).toEqual([])
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: 'Media Library' })).toHaveCount(0)
    await page.keyboard.press('Control+k')
    const search = page.getByRole('combobox', { name: 'Search commands' })
    await search.fill('media library')
    await search.press('Enter')
    await expect(page.getByLabel('Search media')).toBeFocused()
  })
})
