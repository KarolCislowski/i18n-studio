import { metadataStore } from './metadata'
import { it, expect, afterEach, afterAll } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { prepareSource } from './source'
const root = mkdtempSync(join(tmpdir(), 'studio-source-'))
const text =
  "import {useTranslations} from 'next-intl'\nconst t=useTranslations();const el=<b>Pay</b>"
const location = {
  path: 'Card.tsx',
  line: 2,
  offset: text.indexOf('Pay'),
  revision: createHash('sha256').update(text).digest('hex'),
}
const file = join(root, location.path)
writeFileSync(file, text)
symlinkSync(file, join(root, 'link.tsx'))
afterAll(() => rmSync(root, { recursive: true, force: true }))
afterEach(() => writeFileSync(file, text))

it.each(['../Card.tsx', 'node_modules/Card.tsx', 'link.tsx', 'Card.js', '/tmp/Card.tsx'])(
  'refuses unsafe source path %s',
  (path) => {
    expect(() => prepareSource(root, { ...location, path }, 'pay')).toThrow(/source path/i)
  },
)
it('rolls back the source if the catalog commit fails', () => {
  const plan = prepareSource(root, location, 'pay')
  expect(plan.after).toBe("<b>{t('pay')}</b>")
  expect(() =>
    plan.apply(() => {
      throw new Error('conflict')
    }),
  ).toThrow('conflict')
  expect(readFileSync(file, 'utf8')).toBe(text)
})
it('rechecks the source immediately before writing', () => {
  const plan = prepareSource(root, location, 'pay')
  writeFileSync(file, text + ' ')
  expect(() => plan.apply(() => {})).toThrow(/source changed/i)
  expect(readFileSync(file, 'utf8')).toBe(text + ' ')
})

it('rejects source replacement when a reviewed occurrence is excluded in another session', () => {
  const occurrence = 'a'.repeat(64)
  const target = { ...location, occurrence }
  const plan = prepareSource(root, target, 'pay')
  metadataStore(root).setExcluded(occurrence, true)
  expect(() => plan.apply(() => {})).toThrow(/excluded/i)
  expect(() => prepareSource(root, target, 'pay')).toThrow(/excluded/i)
  expect(readFileSync(file, 'utf8')).toBe(text)
})
