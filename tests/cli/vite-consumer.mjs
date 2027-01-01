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
      import('dev-i18n-studio/react').then(({StudioPreview}) => console.log(typeof StudioPreview))
    }
    createRoot(document.getElementById('root')).render(<h1>Independent Vite consumer</h1>)
  `,
  )
  writeFileSync(
    join(dir, 'vite.config.mjs'),
    `
    import {defineConfig} from 'dev-i18n-studio'
    import {studioVite} from 'dev-i18n-studio/vite'
    import {StudioPreview} from 'dev-i18n-studio/react'
    if (typeof StudioPreview !== 'function') throw Error('Missing React export')
    import {previewCatalog} from 'dev-i18n-studio/pseudo'
    import {connectStudio} from 'dev-i18n-studio/bridge'
    if (typeof connectStudio !== 'function' || typeof previewCatalog !== 'function' || typeof defineConfig !== 'function') throw Error('Missing Studio export')
    export default {plugins:[studioVite()]}
  `,
  )
  run(process.execPath, [
    '--input-type=module',
    '-e',
    `
    import assert from 'node:assert/strict'
    import {createServer} from 'vite'
    import {studioVite} from 'dev-i18n-studio/vite'
    process.env.I18N_STUDIO_ORIGIN='http://localhost:4403'
    const plugin=studioVite({i18next:{defaultNS:'cart'}})
    plugin.configResolved({root:process.cwd()})
    const source="import {useTranslation} from 'react-i18next';function Cart(){const {t}=useTranslation();return <p>{t('title')}</p>}"
    const transformed=await plugin.transform(source,process.cwd()+'/Cart.jsx')
    assert.ok(transformed.code.includes('data-i18n-key={"cart.title"}'))
    const server=await createServer({server:{middlewareMode:true,hmr:false}, optimizeDeps:{noDiscovery:true}})
    try {
      const result=await server.transformRequest('/src.jsx')
      assert.match(result.code,/data-i18n-static/)
    } finally {
      await server.close()
    }
  `,
  ])
  run(join(dir, 'node_modules/.bin/vite'), ['build'])
  const assets = join(dir, 'dist/assets')
  const bundle = readdirSync(assets)
    .filter((name) => name.endsWith('.js'))
    .map((name) => readFileSync(join(assets, name), 'utf8'))
    .join('\n')
  assert.match(bundle, /Independent Vite consumer/)
  assert.doesNotMatch(
    bundle,
    /data-i18n-key|data-i18n-static|i18n:select|i18n:language|__i18nSample/,
  )
}
