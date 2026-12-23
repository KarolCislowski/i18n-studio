import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

function snapshot(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true }).map((entry) => {
    const file = join(entry.parentPath, entry.name)
    return [file, entry.isFile() ? readFileSync(file) : null]
  })
}

export function verifyAudit(bin) {
  const root = mkdtempSync(join(tmpdir(), 'studio-audit-'))
  const cwd = join(root, 'apps/shop')
  const write = (file, content) => writeFileSync(join(cwd, file), content)
  function run(args, code) {
    const result = spawnSync(bin, args, { cwd, encoding: 'utf8', timeout: 15000 })
    assert.equal(result.status, code, args.join(' ') + ' ' + result.stderr + ' ' + result.stdout)
    return result
  }
  function audit(args, code) {
    const before = snapshot(root)
    const result = run(['audit', ...args], code)
    assert.deepEqual(snapshot(root), before)
    return result
  }
  try {
    mkdirSync(join(cwd, 'messages'), { recursive: true })
    write('messages/en.json', '{"title":"Home"}')
    write('messages/pl.json', '{"title":"Start"}')
    write('Panel.tsx', 'export const Panel = () => <button>Send</button>')
    const config = 'i18n-studio.config.ts'
    write(
      config,
      `console.log('Trusted config')
export default {appOrigin:'http://localhost:3000',messages:'messages',languages:{en:'English',pl:'Polish'},views:[{name:'Home',path:'/'}],groups:{}}`,
    )
    run(['check', '--write-baseline', 'known.json'], 0)
    const compare = ['--trusted-config', '--baseline', 'known.json']
    write('messages/pl.json', '{}')
    const result = audit(compare, 1)
    assert.match(result.stderr, /Trusted config/)
    const report = JSON.parse(result.stdout)
    assert.equal(report.version, 1)
    assert.equal(report.scope, 'project')
    assert.equal(report.complete, true)
    assert.deepEqual(
      report.issues.map((i) => [i.code, i.status]),
      [
        ['missing', 'new'],
        ['hardcoded', 'known'],
      ],
    )
    write('messages/pl.json', '{"title":"Start"}')
    assert.equal(JSON.parse(audit(compare, 0).stdout).issues[0].status, 'known')
    assert.equal(JSON.parse(audit(['--trusted-config'], 1).stdout).issues[0].status, 'unclassified')
    // Rehearse a scoped migration, translation, key move and review against the original baseline.
    const baseline = readFileSync(join(cwd, 'known.json'), 'utf8')
    const panel = (key) => `import {useTranslations} from 'next-intl'
export function Panel(){const t=useTranslations('actions'); return <button>{t('${key}')}</button>}`
    write('Panel.tsx', panel('send'))
    write('messages/en.json', JSON.stringify({ title: 'Home', actions: { send: 'Send' } }))
    const missing = JSON.parse(audit(compare, 1).stdout)
    assert.deepEqual(
      missing.issues.map((i) => [i.code, i.key, i.status]),
      [['missing', 'actions.send', 'new']],
    )
    write('messages/pl.json', JSON.stringify({ title: 'Start', actions: { send: 'Wyślij' } }))
    assert.deepEqual(JSON.parse(audit(compare, 0).stdout).issues, [])
    write('Panel.tsx', panel('submit'))
    write('messages/en.json', JSON.stringify({ title: 'Home', actions: { submit: 'Send' } }))
    write('messages/pl.json', JSON.stringify({ title: 'Start', actions: { submit: 'Wyślij' } }))
    assert.deepEqual(JSON.parse(audit(compare, 0).stdout).issues, [])
    assert.equal(readFileSync(join(cwd, 'known.json'), 'utf8'), baseline)
    write('Panel.tsx', 'export const Panel = () => <button>Send</button>')
    write('messages/en.json', '{"title":"Home"}')
    write('messages/pl.json', '{"title":"Start"}')
    write('Broken.tsx', 'export function Broken(')
    const partial = JSON.parse(audit(compare, 2).stdout)
    assert.equal(partial.complete, false)
    assert.ok(partial.skippedText > 0)
    assert.equal(partial.issues[0].status, 'unclassified')
    rmSync(join(cwd, 'Broken.tsx'))
    assert.match(audit(['--trusted-config', '--baseline', 'missing.json'], 2).stderr, /baseline/)
    assert.match(audit(['--write-baseline', 'new.json'], 2).stderr, /Usage/)
    write(config, "throw Error('must never import')")
    assert.equal(JSON.parse(audit([], 1).stdout).scope, 'sources')
    rmSync(join(cwd, config))
    assert.match(audit(['--trusted-config'], 2).stderr, /Missing/)
    assert.match(audit(['--baseline', 'known.json'], 2).stderr, /Usage/)
    write('Panel.tsx', 'export const Panel = () => null')
    assert.equal(JSON.parse(audit([], 0).stdout).complete, true)
    write('../../package.json', '{"workspaces":["apps/*","packages/*"]}')
    write('package.json', '{"name":"shop"}')
    for (const name of ['ui', 'other']) {
      const dir = '../../packages/' + name
      mkdirSync(join(cwd, dir), { recursive: true })
      write(dir + '/package.json', JSON.stringify({ name }))
      write(dir + '/Nav.tsx', 'export const Nav = () => <a>Home</a>')
    }
    write('i18n-studio.workspaces.json', '{"packages":["packages/ui"]}')
    const shared = JSON.parse(audit([], 1).stdout)
    assert.deepEqual(
      shared.issues.map((i) => i.path),
      ['@workspace/packages/ui/Nav.tsx'],
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}
