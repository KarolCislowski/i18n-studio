import { test, expect } from '@playwright/test'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
  readdirSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { createShop } from './createShop'

const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
const next = resolve('apps/playground-next/node_modules/next/dist/bin/next')

test('a configured app can opt into typed localized media without Studio at runtime', async ({
  page,
}) => {
  test.setTimeout(120000)
  const cwd = mkdtempSync(join(tmpdir(), 'studio-media-'))
  const env = { ...process.env, HOME: cwd, USERPROFILE: cwd, NEXT_TELEMETRY_DISABLED: '1' }
  const run = (...args: string[]) => promisify(execFile)(process.execPath, args, { cwd, env })
  const write = (name: string, body: string) => writeFileSync(join(cwd, name), body)
  try {
    createShop(cwd)
    const directory = join(cwd, 'src/messages')
    mkdirSync(directory)
    write(
      'i18n-studio.config.ts',
      'export default ' +
        JSON.stringify({
          messages: 'src/messages',
          languages: { en: 'English', pl: 'Polish', sv: 'Swedish' },
          fallbacks: { sv: 'pl', pl: 'en' },
          views: [{ path: '/', name: 'Home' }],
          groups: {},
          appOrigin: 'http://localhost:3000',
        }),
    )
    await expect(run(cli, 'media', 'init', '--force')).rejects.toThrow(/media init/)
    expect(readdirSync(directory)).toEqual([])
    const media = join(directory, 'media')
    symlinkSync(join(cwd, 'src/app/api'), media, 'junction')
    await expect(run(cli, 'media', 'init')).rejects.toThrow(/already exists/)
    expect(readdirSync(join(cwd, 'src/app/api'))).toEqual(['route.ts'])
    rmSync(media)
    await run(cli, 'media', 'init')
    expect(readFileSync(join(media, 'manifest.json'), 'utf8').trim()).toBe('{}')
    for (const name of ['client.ts', 'server.ts', 'resolveMedia.ts']) {
      write(
        'src/messages/media/' + name,
        readFileSync(resolve('tests/fixtures/media-1.4', name + '.txt'), 'utf8'),
      )
    }
    rmSync(join(media, 'markets.json'), { force: true })
    const update = async (action: string) => {
      const { stdout } = await run(cli, 'media', action)
      const plan = JSON.parse(stdout)
      expect(plan.changes).toHaveLength(4)
      await run(cli, 'media', action, '--apply', plan.revision)
    }
    await update('upgrade')
    await update('undo')
    expect(readdirSync(media)).not.toContain('markets.json')
    await update('upgrade')
    write(
      'src/messages/media/markets.json',
      JSON.stringify([
        { id: 'se', name: 'Sweden' },
        { id: 'pl', name: 'Poland' },
      ]),
    )
    const manifest = JSON.stringify({
      terms: {
        type: 'document',
        marketRequired: true,
        markets: { se: { shared: '/se.pdf' }, dk: { shared: '/dk.pdf' } },
      },
      'tour.poster': {
        type: 'image',
        variants: { en: '/poster.webp' },
        accessibility: { altKey: 'cover' },
      },
      'tour.shared': {
        type: 'video',
        shared: '/film.mp4',
        markets: { se: { shared: '/se.mp4' }, pl: { shared: '/pl.mp4' } },
        accessibility: { poster: 'tour.poster', captions: 'cc', transcript: 'text' },
      },
      cc: {
        type: 'subtitles',
        variants: { pl: '/pl.vtt' },
        markets: { se: { variants: { pl: '/se-pl.vtt' } } },
      },
      text: { type: 'document', variants: { sv: '/sv.pdf' } },
      'tour.film': { type: 'video', variants: { sv: '/sv.mp4', en: '/en.mp4' } },
    })
    write('src/messages/media/manifest.json', manifest)
    await expect(run(cli, 'media', 'init')).rejects.toThrow(/already exists/)
    expect(readFileSync(join(media, 'manifest.json'), 'utf8')).toBe(manifest)
    write(
      'next.config.mjs',
      `import createNextIntlPlugin from 'next-intl/plugin'
export default createNextIntlPlugin('./src/request.ts')({})`,
    )
    write(
      'src/request.ts',
      `import {getRequestConfig} from 'next-intl/server'
export default getRequestConfig(async()=>({locale:'sv',messages:{cover:'Cykel'}}))`,
    )
    write(
      'src/app/Film.tsx',
      `'use client'
import {useLocalizedMedia} from '../messages/media/client'
import {useTranslations} from 'next-intl'
import {useState} from 'react'
export function Film(){
  const media=useLocalizedMedia()
  const local=useLocalizedMedia('se')
  const [shown,show]=useState(false)
  const src:string|undefined=media('tour.film')
  const t=useTranslations()
  const {altKey}=media.details('tour.poster')
  return <><span>{local('tour.shared')} · {local.details('tour.shared').captions?.src}</span><img src={media('tour.poster')} alt={altKey?t(altKey):''}/><button onClick={()=>show(true)}>{shown?src:'Play'}</button></>
}`,
    )
    write(
      'src/app/page.tsx',
      `import {NextIntlClientProvider} from 'next-intl'
import {getLocalizedMedia} from '../messages/media/server'
import {Film} from './Film'
export default async function Page(){
  const media=await getLocalizedMedia()
  const local=await getLocalizedMedia('pl')
  const unknown=await getLocalizedMedia('dk')
  const {poster,captions,transcript}=media.details('tour.shared')
  return <NextIntlClientProvider><p>{local('tour.shared')} · {unknown('terms') ?? 'missing'} · {media('terms') ?? 'missing'}</p><video src={media('tour.shared')} poster={poster}>{captions&&<track kind="captions" {...captions}/>}</video><a href={transcript}>Text</a><h1>{media('tour.poster')}</h1><Film/></NextIntlClientProvider>
}`,
    )
    write(
      'invalid.ts',
      `import {useLocalizedMedia} from './src/messages/media/client'
export function useInvalid(){return useLocalizedMedia()('tour.typo')}`,
    )
    const error = await run(resolve('node_modules/typescript/bin/tsc'), '--noEmit').then(
      () => '',
      (e: { stdout: string }) => e.stdout,
    )
    expect(error).toMatch(/TS2345.*tour.typo/)
    rmSync(join(cwd, 'invalid.ts'))
    await run(next, 'build', '--webpack').catch((e: { stdout: string; stderr: string }) => {
      throw Error(e.stdout + e.stderr)
    })
    const server = spawn(process.execPath, [next, 'start', '-H', 'localhost', '-p', '0'], {
      cwd,
      env,
    })
    const exit = once(server, 'exit')
    try {
      let output = ''
      server.stdout.on('data', (data) => {
        output += String(data)
      })
      await expect.poll(() => output).toMatch(/http:\/\/localhost:\d+/)
      const origin = output.match(/http:\/\/localhost:\d+/)?.[0]
      if (!origin) throw Error(output)
      await expect(async () => {
        await page.goto(origin)
        await expect(page.getByRole('heading')).toHaveText('/poster.webp', { timeout: 1000 })
      }).toPass({ timeout: 15000 })
      await expect(page.getByText('/se.mp4 · /se-pl.vtt')).toBeVisible()
      await expect(page.getByText('/pl.mp4 · missing · missing')).toBeVisible()
      await expect(page.getByRole('img')).toHaveAttribute('alt', 'Cykel')
      await expect(page.locator('video')).toHaveAttribute('poster', '/poster.webp')
      await expect(page.locator('track')).toHaveAttribute('srclang', 'pl')
      await expect(page.getByRole('link')).toHaveAttribute('href', '/sv.pdf')
      await page.getByRole('button', { name: 'Play' }).click()
      await expect(page.getByRole('button')).toHaveText('/sv.mp4')
    } finally {
      server.kill()
      await exit
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
