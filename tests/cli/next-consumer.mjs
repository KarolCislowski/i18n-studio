import { verifyIsolation } from './isolation.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { rmSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

function linkPeers(dir) {
  // The consumer has already installed the tarball and linked TypeScript for the scanner.
  for (const peer of ['next', 'react', 'react-dom', '@types']) {
    const root = peer === '@types' ? '.' : 'apps/playground-next'
    symlinkSync(resolve(root, 'node_modules', peer), join(dir, 'node_modules', peer), 'junction')
  }
}

function verifyMediaUpgrade(dir, name, media) {
  const registry = join(media, 'markets.json')
  assert.deepEqual(JSON.parse(readFileSync(registry, 'utf8')), [])
  for (const helper of ['server.ts', 'client.ts', 'resolveMedia.ts']) {
    writeFileSync(
      join(media, helper),
      readFileSync(resolve('tests/fixtures/media-1.4', helper + '.txt')),
    )
  }
  rmSync(registry)
  const run = (...args) =>
    execFileSync(join(dir, 'node_modules/.bin', name), ['media', ...args], {
      cwd: dir,
      env: { ...process.env, HOME: dir, USERPROFILE: dir },
      encoding: 'utf8',
    })
  for (const action of ['upgrade', 'undo', 'upgrade']) {
    const plan = JSON.parse(run(action))
    assert.equal(plan.changes.length, 4)
    run(action, '--apply', plan.revision)
  }
  assert.deepEqual(JSON.parse(readFileSync(registry, 'utf8')), [])
  writeFileSync(registry, JSON.stringify([{ id: 'se', name: 'Sweden' }]))
}
export function buildNextConsumer(dir, name, { installed = false, src = false } = {}) {
  if (!installed) linkPeers(dir)
  verifyIsolation(dir, ['vite'])
  const app = src ? 'src/app' : 'app'
  const catalogs = installed ? 'messages' : 'translations'
  const media = join(dir, catalogs, 'media')
  const init = () =>
    execFileSync(join(dir, 'node_modules/.bin', name), ['media', 'init'], {
      cwd: dir,
      stdio: 'pipe',
    })
  init()
  const file = join(media, 'manifest.json')
  assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {})
  const manifest = JSON.stringify({
    'shop.guide': { type: 'image', variants: { en: '/media/en/guide.png' } },
  })
  writeFileSync(file, manifest)
  assert.throws(init, /already exists/)
  assert.equal(readFileSync(file, 'utf8'), manifest)
  verifyMediaUpgrade(dir, name, media)
  assert.equal(readFileSync(file, 'utf8'), manifest)
  writeFileSync(
    file,
    JSON.stringify({
      ...JSON.parse(manifest),
      'shop.lesson': {
        type: 'video',
        marketRequired: true,
        markets: { se: { shared: '/se.webm' } },
        accessibility: { captions: 'shop.cc' },
      },
      'shop.cc': {
        type: 'subtitles',
        marketRequired: true,
        markets: { se: { variants: { en: '/se/en.vtt' } } },
      },
    }),
  )
  mkdirSync(join(dir, app), { recursive: true })
  writeFileSync(
    join(dir, 'next.config.mjs'),
    `
    import {studioRules} from '${name}'
    export default { turbopack: { rules: studioRules() } }
  `,
  )
  writeFileSync(
    join(dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        resolveJsonModule: true,
        skipLibCheck: true,
        moduleResolution: 'bundler',
        module: 'esnext',
        jsx: 'react-jsx',
        target: 'ES2023',
      },
      include: [app + '/**/*.tsx'],
    }),
  )
  writeFileSync(
    join(dir, app, 'layout.tsx'),
    `
    export default function Layout({children}: {children: React.ReactNode}) {
      return <html><body>{children}</body></html>
    }
  `,
  )
  writeFileSync(
    join(dir, app, 'FallbackPreview.tsx'),
    `
    import {defineConfig} from '${name}'
    import {Inspection} from '${name}/client'
    import type {Connection} from '${name}/bridge'
    const config=defineConfig({
      appOrigin:'http://localhost:3000',messages:'messages',
      languages:{en:'English',pl:'Polish'},fallbacks:{pl:'en'},
      views:[{name:'Home',path:'/'}],groups:{}
    })
    export function FallbackPreview({origin}:{origin:string}){
      const catalogs={en:{home:'Home'},pl:{}}
      const connection:Connection={origin,locale:'pl',catalogs,renderedCatalog:catalogs.en}
      return <Inspection {...connection} profileLocale={config.fallbacks!.pl} mode="pl" />
    }
    `,
  )
  writeFileSync(
    join(dir, app, 'Market.tsx'),
    `
  'use client'
  import {localizedMedia} from '${src ? '../../' : '../'}${catalogs}/media/resolveMedia'
  export function Market({locale}:{locale:string}) {
    return <span>{localizedMedia(locale,'se').details('shop.lesson').captions?.src}</span>
  }
  `,
  )
  writeFileSync(
    join(dir, app, 'page.tsx'),
    `
    ${installed ? "import {createTranslator} from 'next-intl'; import messages from '../messages/en.json'" : ''}
    import {localizedMedia} from '${src ? '../../' : '../'}${catalogs}/media/resolveMedia'
    import {Market} from './Market'
    import {getStudioLanguage, requestSamples} from '${name}/next'
    import {Inspection} from '${name}/client'
    export default async function Page() {
      const {origin, locale, mode} = await getStudioLanguage('en', ['en'])
      const media=localizedMedia(locale)
      const labels=requestSamples(undefined,locale,{count:{value:1}})
      ${installed ? 'const t=createTranslator({locale,messages})' : ''}
      if(media('shop.lesson')||localizedMedia(locale,'dk')('shop.lesson'))throw Error('Required market leaked')
      return <main>Sample page <Market locale={locale}/><span>{localizedMedia(locale,'se')('shop.lesson')}</span> <img alt="" src={media('shop.guide')}/><span>{labels.count.value}</span>${installed ? "<p>{t('title')}</p>" : ''}{origin && <Inspection origin={origin} locale={locale}
        profileLocale="en" mode={mode} catalogs={{}} />}</main>
    }
  `,
  )
  execFileSync(
    process.execPath,
    [join(dir, 'node_modules/next/dist/bin/next'), 'build', '--webpack'],
    {
      cwd: dir,
      stdio: 'inherit',
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1', NODE_ENV: 'production' },
    },
  )
  const html = readFileSync(join(dir, '.next/server/app/index.html'), 'utf8')
  assert.match(html, /Sample page/)
  assert.ok(html.includes('<span>/se.webm</span>'))
  assert.ok(html.includes('<span>/se/en.vtt</span>'))
  assert.match(html, /<img [^>]*src="\/media\/en\/guide.png"/)
}
