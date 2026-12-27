import assert from 'node:assert/strict'
import { writeFileSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { verifyIsolation } from './isolation.mjs'

export function buildViteConsumer(dir, run) {
  verifyIsolation(dir, ['next', 'next-intl'])
  writeFileSync(
    join(dir, 'index.html'),
    '<div id="root"></div><script type="module" src="/src.jsx"></script>',
  )
  writeFileSync(
    join(dir, 'src.jsx'),
    `
    import React from 'react'
    import {createRoot} from 'react-dom/client'
    if (import.meta.env.DEV) {
      import('dev-i18n-studio/bridge').then(({connectStudio}) => console.log(typeof connectStudio))
    }
    createRoot(document.getElementById('root')).render(<h1>Independent Vite consumer</h1>)
  `,
  )
  writeFileSync(
    join(dir, 'vite.config.mjs'),
    `
    import {defineConfig} from 'dev-i18n-studio'
    import {previewCatalog} from 'dev-i18n-studio/pseudo'
    import {connectStudio} from 'dev-i18n-studio/bridge'
    if (typeof connectStudio !== 'function' || typeof previewCatalog !== 'function' || typeof defineConfig !== 'function') throw Error('Missing Studio export')
    export default {}
  `,
  )
  run(join(dir, 'node_modules/.bin/vite'), ['build'])
  const assets = join(dir, 'dist/assets')
  const bundle = readdirSync(assets)
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(join(assets, name), 'utf8'))
    .join('\n')
  assert.match(bundle, /Independent Vite consumer/)
  assert.doesNotMatch(bundle, /data-i18n-key|i18n:select|__i18nSample/)
}
