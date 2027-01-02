import { rmSync, cpSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const app = process.argv[2] === 'i18next' ? 'apps/playground-i18next' : 'apps/playground-react'
const site = join(app, '.next-e2e/site')
mkdirSync(site, { recursive: true })
// A removed or renamed component must not survive in the disposable source tree.
rmSync(join(site, 'src'), { recursive: true, force: true })
for (const entry of [
  'src',
  'index.html',
  'vite.config.ts',
  'package.json',
  'i18n-studio.config.ts',
]) {
  cpSync(join(app, entry), join(site, entry), { recursive: true })
}
const config = JSON.parse(readFileSync(join(app, 'tsconfig.json'), 'utf8'))
config.extends = '../../../../tsconfig.base.json'
writeFileSync(join(site, 'tsconfig.json'), JSON.stringify(config))
