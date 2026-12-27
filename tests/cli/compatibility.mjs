import { buildViteConsumer } from './vite-consumer.mjs'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { buildNextConsumer } from './next-consumer.mjs'

const [, , archive, manager, stack] = process.argv
const stacks = {
  vite: { vite: '8.4.2', react: '19.3.1', ts: '6.0.3' },
  previous: { next: '16.4.6', react: '19.2.9', intl: '4.16.4', ts: '5.9.3' },
  workspace: { next: '16.5.1', react: '19.3.1', intl: '4.17.2', ts: '6.0.3' },
}
assert.ok(Object.hasOwn(stacks, stack))
assert.ok(['npm', 'pnpm', 'yarn'].includes(manager))
const { next, react, intl, ts, vite } = stacks[stack]
const dir = mkdtempSync(join(tmpdir(), 'studio-matrix-'))
const name = 'dev-i18n-studio'
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  YARN_NODE_LINKER: 'node-modules',
  YARN_ENABLE_SCRIPTS: '0',
}
const run = (bin, args) => execFileSync(bin, args, { cwd: dir, stdio: 'inherit', env })
try {
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({
      private: true,
      type: 'module',
      packageManager: { pnpm: 'pnpm@12.18.0', yarn: 'yarn@4.18.0' }[manager],
      dependencies: { next, react, 'react-dom': react, 'next-intl': intl },
      devDependencies: {
        vite,
        [name]: 'file:' + resolve(archive),
        typescript: ts,
        '@types/node': '24',
        '@types/react': '19',
        '@types/react-dom': '19',
      },
    }),
  )
  run(manager, manager === 'yarn' ? ['install', '--no-immutable'] : ['install', '--ignore-scripts'])
  const stackDependencies = vite ? ['vite'] : ['next', 'next-intl']
  for (const dependency of [name, ...stackDependencies, 'react', 'react-dom', 'typescript']) {
    const { version } = JSON.parse(
      readFileSync(join(dir, 'node_modules', dependency, 'package.json'), 'utf8'),
    )
    console.log(dependency, version)
  }
  if (vite) buildViteConsumer(dir, run)
  else verifyNext()
} finally {
  rmSync(dir, { recursive: true, force: true })
}

function verifyNext() {
  mkdirSync(join(dir, 'messages'))
  writeFileSync(join(dir, 'messages/en.json'), JSON.stringify({ title: 'Independent consumer' }))
  writeFileSync(
    join(dir, 'i18n-studio.config.ts'),
    `
 import {defineConfig} from 'dev-i18n-studio'
 export default defineConfig({appOrigin:'http://localhost:3000',messages:'messages',languages:{en:'English'},views:[{name:'Home',path:'/'}],groups:{}})
 `,
  )
  run(join(dir, 'node_modules/.bin', name), ['doctor'])
  buildNextConsumer(dir, name, { installed: true })
  const html = readFileSync(join(dir, '.next/server/app/index.html'), 'utf8')
  assert.match(html, /Independent consumer/)
  assert.doesNotMatch(html, /data-i18n-key|i18n:select|__i18nSample/)
}
