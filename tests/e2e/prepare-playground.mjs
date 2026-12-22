import project from '../../apps/playground-next/i18n-studio.config.ts'
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = 'apps/playground-next'
const docs = process.argv.includes('--docs')
const target = root + (docs ? '/.next-e2e/docs' : '/.next-e2e/site')
if (docs) rmSync(target, { recursive: true, force: true })
mkdirSync(target, { recursive: true })
for (const path of ['src', 'public', 'next.config.ts', 'package.json']) {
  cpSync(root + '/' + path, target + '/' + path, { recursive: true })
}
// Use stable labels even when a developer is editing the live playground.
cpSync('tests/e2e/fixtures', target + '/src/shared/i18n', { recursive: true })
const config = JSON.parse(readFileSync(root + '/tsconfig.json', 'utf8'))
config.extends = '../../../../tsconfig.base.json'
writeFileSync(target + '/tsconfig.json', JSON.stringify(config))
writeFileSync(
  target + '/i18n-studio.config.ts',
  'export default ' +
    JSON.stringify({
      ...project,
      appOrigin: docs ? 'http://localhost:3013' : 'http://localhost:3011',
      studioPort: docs ? 4413 : 4411,
    }),
)
