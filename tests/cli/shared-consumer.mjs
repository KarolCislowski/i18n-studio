import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export function verifySharedImports(dir) {
  // Exercise the packed declarations before linkPeers supplies the Next.js fixture.
  for (const peer of ['next', 'next-intl', 'vite']) {
    assert.equal(existsSync(join(dir, 'node_modules', peer)), false, peer + ' is already installed')
  }
  const fixture = join(dir, 'shared.mts')
  writeFileSync(
    fixture,
    `
    import assert from 'node:assert/strict'
    import { defineConfig, type StudioConfig } from 'dev-i18n-studio'
    import { connectStudio } from 'dev-i18n-studio/bridge'
    import { previewCatalog } from 'dev-i18n-studio/pseudo'

    const config: StudioConfig = defineConfig({
      appOrigin: 'http://localhost:5173',
      languages: { en: 'English' },
      messages: 'messages',
      views: [{ name: 'Home', path: '/' }],
      groups: {}
    })
    assert.equal(config.views[0].path, '/')
    assert.equal(typeof connectStudio, 'function')
    const messages = { home: 'Home' }
    assert.equal(previewCatalog(messages, [messages], 'off'), messages)
  `,
  )
  try {
    execFileSync(
      process.execPath,
      [
        resolve('node_modules/typescript/bin/tsc'),
        '--noEmit',
        '--strict',
        '--module',
        'nodenext',
        '--target',
        'es2023',
        '--skipLibCheck',
        'false',
        '--typeRoots',
        resolve('node_modules/@types'),
        '--types',
        'node',
        fixture,
      ],
      { cwd: dir, stdio: 'inherit' },
    )
    execFileSync(process.execPath, [fixture], { cwd: dir, stdio: 'inherit' })
  } finally {
    rmSync(fixture)
  }
}
