import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { metadataStore } from '../metadata'
import { readReport } from './report'

const dirs: string[] = []
afterEach(() => {
  for (const root of dirs.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'studio-ci-'))
  dirs.push(root)
  const source =
    "import {useTranslations} from 'next-intl';export function Form(){const t=useTranslations('ui');return <><b>{t('absent')}</b><button>Send</button><button>Send</button></>}"
  const path = join(root, 'Form.tsx')
  writeFileSync(path, source)
  const rows = [
    { key: 'ui.name', values: { en: 'Hi {name}', pl: 'Witaj' } },
    { key: 'ui.other', values: { en: '{broken', pl: '  ' } },
  ]
  return { root, source, path, read: () => readReport(root, ['en', 'pl'], rows) }
}
it('joins the same source, catalog and usage signals without exposing unrelated code or translation values', async () => {
  const { read, root } = fixture()
  const result = await read()
  expect(result.languages).toMatchObject([
    { locale: 'en', total: 3, filled: 2 },
    { locale: 'pl', total: 3, filled: 1 },
  ])
  expect(result.issues.map((i) => i.code).sort()).toEqual([
    'empty',
    'hardcoded',
    'hardcoded',
    'icu',
    'mismatch',
    'missing',
    'missing',
  ])
  expect(result.unused).toEqual(['ui.name', 'ui.other'])
  expect(result.repeated).toEqual([{ text: 'Send', count: 2 }])
  expect(JSON.stringify(result)).not.toContain('Witaj')
  expect(JSON.stringify(result)).not.toContain(root)
  expect(await read()).toEqual(result)
  const item = result.issues.find((i) => i.code === 'hardcoded')!
  metadataStore(root).setExcluded(item.occurrence, true)
  expect((await read()).repeated).toEqual([])
})
it('flags incomplete source scans separately from ignored directories', async () => {
  const { read, path } = fixture()
  writeFileSync(path, 'export function Form(')
  expect((await read()).complete).toBe(false)
})

it('compares issue identities and duplicate counts instead of totals or line numbers', async () => {
  const { read, path, source } = fixture()
  const { capture, newIssues } = await import('./baseline')
  const report = await read()
  const baseline = capture(report.issues)
  expect(JSON.stringify(baseline)).not.toContain('Send')
  writeFileSync(path, '// moved\n' + source)
  expect(newIssues((await read()).issues, baseline)).toEqual([])
  writeFileSync(path, source.replace('</button>', '</button><button>Send</button>'))
  expect(newIssues((await read()).issues, baseline)).toMatchObject([
    { code: 'hardcoded', text: 'Send' },
  ])
  writeFileSync(
    path,
    source.replace('<button>Send</button><button>Send</button>', '<button>Confirm</button>'),
  )
  expect(newIssues((await read()).issues, baseline)).toMatchObject([
    { code: 'hardcoded', text: 'Confirm' },
  ])
  expect(newIssues([{ code: 'missing', locale: 'en', key: 'other' }], baseline)).toHaveLength(1)
})
