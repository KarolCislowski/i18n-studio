import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'

const root = mkdtempSync(join(tmpdir(), 'studio-scale-'))
const write = (path, data) => writeFileSync(join(root, path), data)
const read = (path) => readFileSync(join(root, path), 'utf8')
const paths = Array.from({ length: 3000 }, (_, i) => 'cards/Card' + i + '.tsx')
const source =
  "import {useTranslations} from 'next-intl'\nexport function Card(){const t=useTranslations();return <button>Send</button>}"
const en = 'shared/i18n/en.json'
const pl = 'shared/i18n/pl.json'
function catalog(prefix) {
  return Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ['label' + i, prefix + i]))
}
const english = catalog('Label ')
const polish = catalog('Etykieta ')
let cli
try {
  mkdirSync(join(root, 'app'))
  write(
    'package.json',
    JSON.stringify({ name: 'scale', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  write('tsconfig.json', '{}')
  write(
    'app/layout.tsx',
    'export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}\n',
  )
  cli = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    {
      cwd: root,
      env: { ...process.env, HOME: root, USERPROFILE: root },
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  )
  const lines = createInterface({ input: cli.stdout })
  const { value } = await lines[Symbol.asyncIterator]().next()
  const origin = value.trim().split(' ').at(-1)
  const html = await (await fetch(origin)).text()
  const session = JSON.parse(/id="project-report">(.+?)<\/script>/.exec(html)[1])
  async function post(action, input = {}, expected = 200) {
    const start = performance.now()
    const response = await fetch(origin + '/api/setup/' + action, {
      method: 'POST',
      headers: {
        origin,
        'content-type': 'application/json',
        'x-studio-session': session.token,
        'x-studio-revision': session.revision,
      },
      body: JSON.stringify(input),
    })
    const body = await response.text()
    assert.equal(
      response.status,
      expected,
      action + ' HTTP ' + response.status + ' ' + body.slice(0, 120),
    )
    const result = body ? JSON.parse(body) : {}
    if (result.revision) session.revision = result.revision
    console.log(action, response.status, Math.round(performance.now() - start) + ' ms')
    return result
  }
  await post('apply', { strategy: 'browser', locales: ['en', 'pl'], defaultLocale: 'en' })
  await post('keep', { confirm: true })
  mkdirSync(join(root, 'cards'))
  for (const path of paths) write(path, source)
  write(en, JSON.stringify(english))
  write(pl, JSON.stringify(polish))
  async function scan(expected) {
    const report = await post('scan')
    const rows = report.items.filter((row) => row.text === 'Send')
    assert.equal(rows.length, expected.length)
    assert.deepEqual(new Set(rows.map((row) => row.path)), new Set(expected))
    console.log(rows.length, 'matches,', report.reused, 'reused of', report.scanned)
    return { rows, report }
  }
  await scan(paths)
  const { rows, report } = await scan(paths)
  assert.equal(report.reused, report.scanned)
  const chosen = rows.filter((_, i) => i % 3 !== 0)
  const selected = new Set(chosen.map((row) => row.path))
  const ids = chosen.map((row) => row.id)
  assert.equal(selected.size, 2000)
  const values = { en: 'Send', pl: 'Wyślij' }
  async function review() {
    const { token, changes } = await post('review-copy', {
      ids,
      locale: 'en',
      key: 'actions.send',
      values,
    })
    assert.equal(changes.length, ids.length)
    assert.deepEqual(new Set(changes.map((change) => change.id)), new Set(ids))
    return { token }
  }
  await post('review-copy', { ids, values: { pl: 'x'.repeat(16384) } }, 413)
  await post('review-copy', { ids: Array(14).fill(ids).flat() }, 413)
  const stale = await review()
  polish.label4999 = 'Zmieniona etykieta'
  write(pl, JSON.stringify(polish))
  await post('apply-copy', stale, 409)
  for (const path of paths) assert.equal(read(path), source, path)
  assert.equal(read(en), JSON.stringify(english))
  assert.equal(read(pl), JSON.stringify(polish))
  await post('apply-copy', await review())
  const updated = source.replace('Send', "{t('actions.send')}")
  for (const path of paths) assert.equal(read(path), selected.has(path) ? updated : source, path)
  assert.deepEqual(JSON.parse(read(en)), { ...english, actions: { send: values.en } })
  assert.deepEqual(JSON.parse(read(pl)), { ...polish, actions: { send: values.pl } })
  await scan(paths.filter((path) => !selected.has(path)))
  if (process.platform === 'linux') {
    const status = readFileSync('/proc/' + cli.pid + '/status', 'utf8')
    console.log('CLI peak RSS', Number(/VmHWM:\s+(\d+)/.exec(status)[1]) / 1024, 'MiB')
  }
} finally {
  if (cli?.kill()) await once(cli, 'close')
  rmSync(root, { recursive: true, force: true })
}
