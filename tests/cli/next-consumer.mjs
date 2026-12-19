import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

function linkPeers(dir) {
  // The consumer has already installed the tarball and linked TypeScript for the scanner.
  for (const peer of ['next', 'react', 'react-dom', '@types']) {
    const root = peer === '@types' ? '.' : 'apps/playground-next'
    symlinkSync(resolve(root, 'node_modules', peer), join(dir, 'node_modules', peer), 'junction')
  }
}

export function buildNextConsumer(dir, name, { installed = false } = {}) {
  if (!installed) linkPeers(dir)
  mkdirSync(join(dir, 'app'))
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
      include: ['app/**/*.tsx'],
    }),
  )
  writeFileSync(
    join(dir, 'app/layout.tsx'),
    `
    export default function Layout({children}: {children: React.ReactNode}) {
      return <html><body>{children}</body></html>
    }
  `,
  )
  writeFileSync(
    join(dir, 'app/FallbackPreview.tsx'),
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
    join(dir, 'app/page.tsx'),
    `
    ${installed ? "import {createTranslator} from 'next-intl'; import messages from '../messages/en.json'" : ''}
    import {getStudioLanguage, requestSamples} from '${name}/next'
    import {Inspection} from '${name}/client'
    export default async function Page() {
      const {origin, locale, mode} = await getStudioLanguage('en', ['en'])
      const labels=requestSamples(undefined,locale,{count:{value:1}})
      ${installed ? 'const t=createTranslator({locale,messages})' : ''}
      return <main>Sample page <span>{labels.count.value}</span>${installed ? "<p>{t('title')}</p>" : ''}{origin && <Inspection origin={origin} locale={locale}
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
  assert.match(readFileSync(join(dir, '.next/server/app/index.html'), 'utf8'), /Sample page/)
}
