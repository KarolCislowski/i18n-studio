import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const root = 'apps/playground-next'
const target = root + '/.next-e2e/site'
mkdirSync(target, { recursive: true })
for (const path of ['src', 'next.config.ts', 'package.json']) {
  cpSync(root + '/' + path, target + '/' + path, { recursive: true })
}
const config = JSON.parse(readFileSync(root + '/tsconfig.json', 'utf8'))
config.extends = '../../../../tsconfig.base.json'
writeFileSync(target + '/tsconfig.json', JSON.stringify(config))
