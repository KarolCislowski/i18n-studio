import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export function verifyHealth(dir) {
  const run = (args, expected = 0) => {
    const result = spawnSync(join(dir, 'node_modules/.bin/dev-i18n-studio'), args.split(' '), {
      cwd: dir,
      encoding: 'utf8',
      timeout: 10000,
    })
    assert.equal(result.status, expected, args + ' ' + result.stderr + ' ' + result.stdout)
    return result
  }
  const source = join(dir, 'Panel.tsx')
  const config = join(dir, 'i18n-studio.config.ts')
  const catalog = join(dir, 'translations/en.json')
  const original = readFileSync(catalog, 'utf8')
  assert.match(run('scan').stdout, /Panel.tsx:1:.*Review order/)
  assert.match(run('doctor', 2).stderr, /init/)
  writeFileSync(
    config,
    `import {defineConfig} from 'dev-i18n-studio'
 console.log('Config loaded')
 export default defineConfig({appOrigin:'http://localhost:3000',messages:'translations',featureCatalogs:{cart:'features/cart/i18n'},languages:{en:'English'},views:[{name:'Home',path:'/'}],groups:{}})`,
  )
  assert.match(run('doctor').stdout, /2 keys/)
  assert.match(run('check', 1).stdout, /hardcoded/)
  const output = run('report --format json')
  const report = JSON.parse(output.stdout)
  assert.match(output.stderr, /Config loaded/)
  assert.equal(report.version, 1)
  assert.equal(report.languages[0].filled, 2)
  assert.equal(report.issues[0].path, 'Panel.tsx')
  assert.equal(readFileSync(catalog, 'utf8'), original)
  assert.match(run('report --format xml', 2).stderr, /Usage/)
  assert.match(run('check --baseline', 2).stderr, /Usage/)
  assert.match(run('check --baseline absent.json', 2).stderr, /baseline/)
  const baseline = join(dir, 'legacy.json')
  assert.match(run('check --write-baseline legacy.json').stdout, /1 issue/)
  const saved = readFileSync(baseline, 'utf8')
  assert.doesNotMatch(saved, /Review order/)
  assert.match(run('check --write-baseline legacy.json', 2).stderr, /exists/)
  assert.match(run('check --baseline legacy.json').stdout, /0 new/)
  writeFileSync(source, 'const panel=<p>Another action</p>')
  assert.match(run('check --baseline legacy.json', 1).stdout, /Another action/)
  assert.equal(readFileSync(baseline, 'utf8'), saved)
  writeFileSync(baseline, '{"version":42,"fingerprints":[]}')
  assert.match(run('check --baseline legacy.json', 2).stderr, /baseline/)
  writeFileSync(baseline, saved)
  writeFileSync(source, 'export function Broken(')
  assert.match(run('check --baseline legacy.json', 2).stderr, /Incomplete/)
  assert.match(run('check', 2).stderr, /Incomplete/)
  assert.equal(JSON.parse(run('report --format json').stdout).complete, false)
  writeFileSync(
    source,
    "import {useTranslations} from 'next-intl'; export function Panel(){const t=useTranslations('cart');return <p>{t('title')}</p>}",
  )
  assert.match(run('check').stdout, /0 issues/)
  assert.match(run('check --baseline legacy.json').stdout, /0 new/)
  writeFileSync(catalog, '{')
  assert.match(run('doctor', 2).stderr, /catalog/i)
  writeFileSync(catalog, original)
}
