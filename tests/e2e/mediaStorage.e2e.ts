import { test, expect, type Page } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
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

test('reviews selected uses and bulk shared media in Settings @a11y', async ({ page }) => {
  await withStudio(page, async (cwd, manifest) => {
    rmSync(join(cwd, 'messages/media'), { recursive: true })
    execFileSync(
      process.execPath,
      [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'media', 'init'],
      { cwd },
    )
    mkdirSync(join(cwd, 'public'))
    writeFileSync(join(cwd, 'public/hero.jpg'), 'hero')
    writeFileSync(join(cwd, 'public/tour.mp4'), 'film')
    writeFileSync(
      join(cwd, 'Page.tsx'),
      'export function Home(){return <><img src="/hero.jpg"/><Hero src="/hero.jpg"/></>}',
    )
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await click('Settings')
    await click('Media')
    const discover = page.getByRole('button', { name: 'Discover media', exact: true })
    await expect(discover).toBeVisible({ timeout: 3000 })
    await discover.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Discover media' })
    await dialog.getByRole('button', { name: 'Select visible' }).click()
    await dialog.getByLabel('Use Hero at Page.tsx:1').uncheck()
    await dialog.getByLabel('Key for /hero.jpg').fill('shop.hero')
    await dialog.getByLabel('Language for /hero.jpg').selectOption('pl')
    await dialog.getByRole('button', { name: 'Make selected shared' }).click()
    await expect(dialog.getByLabel('Language for /hero.jpg')).toHaveValue('')
    await checkAccessibility(page, 'Media discovery in settings')
    await click('Review media')
    await expect(dialog.getByText('messages/media/selections.json')).toBeVisible()
    expect(readFileSync(manifest, 'utf8').trim()).toBe('{}')
    await click('Apply media')
    await expect(dialog.getByText('Media changes saved.')).toBeVisible()
    const notes = JSON.parse(readFileSync(join(cwd, 'messages/media/selections.json'), 'utf8'))
    expect(notes['shop.hero']).toHaveLength(1)
    expect(notes['shop.hero'][0].component).toBe('img')
    expect(JSON.parse(readFileSync(manifest, 'utf8'))['shop.hero'].shared).toBe('/hero.jpg')
    await page.reload()
    await click('Media Library')
    await click('Link selected uses')
    const link = page.getByRole('dialog', { name: 'Link media' })
    await expect(link.getByRole('radio')).toHaveCount(1)
    await link.getByRole('radio').press('Space')
    await expect(link.getByLabel('Media key')).toHaveValue('shop.hero')
    await expect(link.getByText('All languages · /hero.jpg', { exact: true })).toBeVisible()
    await checkAccessibility(page, 'Link selected media in dark mode')
    await click('Preview changes')
    await click('Apply changes')
    await expect(link).toHaveCount(0)
    const result = readFileSync(join(cwd, 'Page.tsx'), 'utf8')
    expect(result).toContain('src={media("shop.hero") ?? "/hero.jpg"}')
    expect(result).toContain('<Hero src="/hero.jpg"/>')
  })
})

test('offers opt-in media setup after the wizard has kept the integration @a11y', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-media-init-'))
  mkdirSync(join(cwd, 'app'))
  mkdirSync(join(cwd, 'public'))
  writeFileSync(join(cwd, 'public/poster.webp'), 'picture')
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  writeFileSync(
    join(cwd, 'app/page.tsx'),
    'export default function Page(){return <img src="/poster.webp"/>}',
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'demo', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1) ?? '')
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    for (const name of [
      'Continue',
      'Review plan',
      'Apply changes',
      'Keep changes',
      'Forget undo history',
    ])
      await click(name)
    const discover = page.getByRole('button', { name: 'Discover media', exact: true })
    await expect(discover).toBeVisible({ timeout: 3000 })
    await discover.click()
    await page.getByLabel('Select /poster.webp').check()
    await page.getByLabel('Key for /poster.webp').fill('intro.poster')
    await click('Review media')
    const file = join(cwd, 'shared/i18n/media/manifest.json')
    expect(existsSync(file)).toBe(false)
    await expect(page.getByText('shared/i18n/media/server.ts', { exact: true })).toBeVisible()
    await checkAccessibility(page, 'Wizard media review')
    await click('Apply media')
    await expect(page.getByText('Media changes saved.')).toBeVisible()
    expect(JSON.parse(readFileSync(file, 'utf8'))['intro.poster'].shared).toBe('/poster.webp')
    await page.keyboard.press('Escape')
    await click('File history')
    await page.getByLabel('Applied change').selectOption({ index: 1 })
    await click('Undo batch')
    await expect(page.getByText('Batch undone.')).toBeVisible()
    expect(existsSync(file)).toBe(false)
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('links catalog descriptions, decorative images and independent video resources @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    writeFileSync(
      join(cwd, 'messages/en.json'),
      JSON.stringify({ tour: { alt: 'A blue bicycle', title: 'Bike tour' } }),
    )
    writeFileSync(
      join(cwd, 'messages/pl.json'),
      JSON.stringify({ tour: { alt: 'Niebieski rower' } }),
    )
    writeFileSync(
      manifest,
      JSON.stringify({
        cover: { type: 'image', shared: 'https://example.org/cover.jpg' },
        tour: { type: 'video', shared: 'https://example.org/tour.mp4' },
        cc: { type: 'subtitles', variants: { en: 'https://example.org/en.vtt' } },
        text: { type: 'document', variants: { en: 'https://example.org/en.pdf' } },
      }),
    )
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const read = () => JSON.parse(readFileSync(manifest, 'utf8'))
    async function save() {
      await button('Preview changes').click()
      await button('Apply changes').click()
      await expect(button('Apply changes')).toHaveCount(0)
    }
    await button('Media Library').click()
    const cover = button('cover · All languages https://example.org/cover.jpg')
    await cover.press('Enter')
    await page.getByLabel('Image purpose').selectOption('translated')
    await expect(
      page.getByLabel('Alternative text key').getByRole('option', { name: 'tour.alt' }),
    ).toHaveCount(1)
    await page.getByLabel('Alternative text key').selectOption('tour.alt')
    await expect(page.getByText('Niebieski rower', { exact: true })).toBeVisible()
    await checkAccessibility(page, 'Image alternative text')
    await save()
    expect(read().cover.accessibility).toEqual({ altKey: 'tour.alt' })
    await cover.click()
    await page.getByLabel('Image purpose').selectOption('decorative')
    await save()
    expect(read().cover.accessibility).toEqual({ decorative: true })
    await page.emulateMedia({ colorScheme: 'light' })
    await button('tour · All languages https://example.org/tour.mp4').click()
    await page.getByLabel('Poster image').selectOption('cover')
    await page.getByLabel('WebVTT captions').selectOption('cc')
    await page.getByLabel('Transcript document').selectOption('text')
    await page.getByLabel('Player label key').selectOption('tour.title')
    await checkAccessibility(page, 'Video resources')
    await save()
    expect(read().tour.accessibility).toEqual({
      poster: 'cover',
      captions: 'cc',
      transcript: 'text',
      labelKey: 'tour.title',
    })
    await button('Close media library').click()
    await button('Key usage').click()
    await expect(page.getByText('Linked in Media Library', { exact: true })).toBeVisible()
  })
})

test('compares media variants and rescans local health without remote requests @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    const requests: string[] = []
    page.on('request', (req) => {
      if (req.url().includes('example.org')) requests.push(req.url())
    })
    mkdirSync(join(cwd, 'public'))
    const image = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    )
    const file = join(cwd, 'public/cover.png')
    writeFileSync(file, image)
    const wav = Buffer.alloc(8044)
    wav.write('RIFF')
    wav.writeUInt32LE(8036, 4)
    wav.write('WAVEfmt ', 8)
    wav.writeUInt32LE(16, 16)
    wav.writeUInt16LE(1, 20)
    wav.writeUInt16LE(1, 22)
    wav.writeUInt32LE(8000, 24)
    wav.writeUInt32LE(8000, 28)
    wav.writeUInt16LE(1, 32)
    wav.writeUInt16LE(8, 34)
    wav.write('data', 36)
    wav.writeUInt32LE(8000, 40)
    wav.fill(128, 44)
    writeFileSync(join(cwd, 'public/clip.wav'), wav)
    writeFileSync(
      manifest,
      JSON.stringify({
        cover: { type: 'image', variants: { en: '/cover.png', sv: 'https://example.org/sv.png' } },
        missing: { type: 'audio', shared: '/lost.mp3' },
        audio: { type: 'audio', shared: '/clip.wav' },
      }),
    )
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Media Library').click()
    await button('Compare cover').press('Enter')
    const compare = page.getByRole('dialog', { name: 'Compare media' })
    await expect(compare.locator('canvas:visible')).toHaveCount(2)
    await expect(compare.getByText('From en', { exact: true })).toBeVisible()
    await compare.getByLabel('Right language').selectOption('sv')
    await expect(compare.getByText('https://example.org/sv.png', { exact: true })).toBeVisible()
    await checkAccessibility(page, 'Compare media dark')
    await page.keyboard.press('Escape')
    await page.emulateMedia({ colorScheme: 'light' })
    await button('Compare audio').click()
    await expect(compare.locator('audio')).toHaveCount(2)
    await expect
      .poll(() =>
        compare
          .locator('audio')
          .first()
          .evaluate((player) => (player as HTMLAudioElement).duration),
      )
      .toBe(1)
    await page.keyboard.press('Escape')
    await button('Media Health').click()
    const health = page.getByRole('dialog', { name: 'Media Health' })
    await expect(health.locator('strong').filter({ hasText: 'Unavailable file' })).toBeVisible()
    await expect(health.getByText(/1 × 1/).first()).toBeVisible()
    await checkAccessibility(page, 'Media Health light')
    writeFileSync(file, Buffer.concat([image, Buffer.from('changed')]))
    await button('Scan again').click()
    await expect(health.locator('strong').filter({ hasText: 'Changed source' })).toBeVisible()
    await health.getByLabel('Filter media findings').selectOption('Changed source')
    await expect(health.getByText('/lost.mp3', { exact: true })).toHaveCount(0)
    expect(requests).toEqual([])
  })
})

test('discovers grouped assets from the library and imports with selected replacements @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    rmSync(join(cwd, 'messages/media'), { recursive: true })
    mkdirSync(join(cwd, 'public/images'), { recursive: true })
    const image = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    )
    for (const name of ['hero-en', 'hero-pl', 'other'])
      writeFileSync(join(cwd, 'public/images/' + name + '.png'), image)
    const file = join(cwd, 'Hero.tsx')
    writeFileSync(
      file,
      'export function Hero(){return <><img src="/images/hero-en.png"/><Card image="/images/hero-pl.png"/></>}',
    )
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Media Library').click()
    await expect(button('Discover media')).toBeVisible({ timeout: 3000 })
    await button('Discover media').press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Discover media' })
    await expect(dialog.getByText('Images · 3')).toBeVisible()
    await expect(dialog.locator('canvas:visible')).toHaveCount(3)
    await button('Select suggested groups').click()
    await expect(dialog.getByLabel('Key for /images/hero-pl.png')).toHaveValue('images.hero')
    await expect(dialog.getByLabel('Language for /images/hero-en.png')).toHaveValue('en')
    await button('Clear selection').click()
    await dialog.getByLabel('Select /images/other.png').check()
    await dialog.getByLabel('Select /images/hero-en.png').check()
    await dialog.getByLabel('Assign source language').selectOption('sv')
    await button('Group as language variants').click()
    await expect(button('Review media')).toBeDisabled()
    await dialog.getByLabel('Language for /images/hero-en.png').selectOption('en')
    await expect(button('Review media')).toBeEnabled()
    await expect(dialog.getByLabel('Key for /images/hero-en.png')).toHaveValue('media.other')
    await button('Clear selection').click()
    await dialog.getByLabel('Select /images/other.png').check()
    await button('Exclude from discovery').click()
    await button('Select suggested groups').click()
    await dialog.getByLabel('Replace selected JSX references').check()
    await checkAccessibility(page, 'Library discovery')
    await button('Review media').click()
    await expect(dialog.getByText('Hero.tsx', { exact: true }).first()).toBeVisible()
    await button('Apply media').click()
    await expect(dialog.getByText('Media changes saved.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(button('images.hero · pl · Exact /images/hero-pl.png')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8'))['images.hero'].variants.en).toBe(
      '/images/hero-en.png',
    )
    expect(readFileSync(file, 'utf8')).toContain('media("images.hero")')
    await page.emulateMedia({ colorScheme: 'light' })
    await button('Discover media').click()
    await dialog.getByText('Excluded sources (1)').click()
    await button('Restore').click()
    await checkAccessibility(page, 'Restore excluded media')
    await button('Review media').click()
    await button('Apply media').click()
    await expect(dialog.getByText('Media changes saved.')).toBeVisible()
    expect(JSON.parse(readFileSync(join(cwd, 'messages/media/exclusions.json'), 'utf8'))).toEqual(
      [],
    )
  })
})
