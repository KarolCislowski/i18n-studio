import { afterEach, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { createTranslations } from './creation'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture(jsx: string, scoped = false) {
  const root = mkdtempSync(join(tmpdir(), 'studio-bind-'))
  roots.push(root)
  const dir = join(root, 'messages')
  mkdirSync(dir)
  for (const code of ['en', 'pl']) writeFileSync(join(dir, code + '.json'), '{}')
  const source =
    (scoped ? "import {useTranslations} from 'next-intl'\n" : '') +
    `export function Hero({jobsCount, statistics, user, page, total, price, discount, date}: {jobsCount:number,statistics:{jobs:{total:number}},user:{name:string},page:number,total:number,price:number,discount:number,date:Date}){
 ${scoped ? "const tr=useTranslations('hero')" : ''}
 return <H1 className="hero">${jsx}</H1>
}`
  const path = join(root, 'Hero.tsx')
  writeFileSync(path, source)
  const offset = source.indexOf(jsx, source.indexOf('<H1'))
  const location = {
    path: 'Hero.tsx',
    offset,
    line: source.slice(0, offset).split('\n').length,
    revision: createHash('sha256').update(source).digest('hex'),
  }
  const storage = jsonCatalogs(dir, ['en', 'pl'])
  const send = (bindings: Record<string, string>, value: string, extra = {}) =>
    createTranslations(storage, root, Buffer.from('test'), {
      operation: 'extract',
      key: 'hero.title',
      location,
      bindings,
      values: { en: value },
      existing: {},
      ...extra,
    })
  return { source, read: () => readFileSync(path, 'utf8'), send, path }
}
const jobs = '{count, plural, one {# job} other {# jobs}}'
it.each<[string, Record<string, string>, string]>([
  ['25 000 jobs', { count: '25000' }, jobs],
  ['{jobsCount} jobs', { count: 'jobsCount' }, jobs],
  ['{statistics.jobs.total} jobs', { count: 'statistics.jobs.total' }, jobs],
  ['{jobsCount.toLocaleString()} jobs', { count: 'jobsCount' }, jobs],
  ['Hello {user.name}', { name: 'user.name' }, 'Hello {name}'],
  [
    'Page {page} of {total}',
    { page: 'page', total: 'total' },
    'Page {page, number} of {total, number}',
  ],
  ['{`Welcome ${user.name}`}', { name: 'user.name' }, 'Welcome {name}'],
  ['{price} SEK', { price: 'price' }, '{price, number, ::currency/SEK}'],
  ['{discount}%', { discount: 'discount' }, '{discount, number}%'],
  ['Joined {date}', { date: 'date' }, 'Joined {date, date}'],
  [
    "{jobsCount === 1 ? 'job' : 'jobs'}",
    { count: 'jobsCount' },
    '{count, plural, =1 {job} other {jobs}}',
  ],
])('reviews and applies the exact JSX arguments for %s', async (jsx, bindings, value) => {
  const { source, read, send } = fixture(jsx)
  const plan = await send(bindings, value)
  expect(read()).toBe(source)
  expect(plan.data).toMatchObject({ addsTranslator: true })
  await send(bindings, value, plan.data)
  expect(read()).toContain(
    `<H1 className="hero">{t('hero.title', { ${Object.entries(bindings)
      .map(([name, expr]) => name + ': ' + expr)
      .join(', ')} })}</H1>`,
  )
})
it('supports scoped translators and a selected numeric binding instead of a fixed count', async () => {
  const { send, read, path, source } = fixture('25 000 jobs', true)
  const plan = await send({ count: 'jobsCount' }, jobs)
  expect('after' in plan.data && plan.data.after).toContain("tr('title', { count: jobsCount })")
  writeFileSync(path, source + ' ')
  await expect(send({ count: 'jobsCount' }, jobs, plan.data)).rejects.toThrow(/changed/)
  expect(read()).toBe(source + ' ')
})
it('rejects forged expressions, missing arguments and conflicts across languages', async () => {
  const { send, read, source } = fixture('{jobsCount} jobs')
  for (const expr of ['jobsCount + 2', 'other', 'user.name', 'jobsCount()'])
    await expect(send({ count: expr }, jobs)).rejects.toThrow()
  await expect(
    send({ count: 'jobsCount' }, jobs, { values: { en: jobs, pl: 'Oferty' } }),
  ).rejects.toThrow()
  await expect(
    send({ count: 'jobsCount' }, '{count, plural, other {{unsafe} jobs}}'),
  ).rejects.toThrow()
  expect(read()).toBe(source)
})

it('ties confirmation to the selected count even when another option is valid', async () => {
  const { send, source, read } = fixture('25 000 jobs', true)
  const plan = await send({ count: '25000' }, jobs)
  const swapped = await send({ count: 'jobsCount' }, jobs, plan.data)
  expect(swapped.status).toBe(403)
  expect(read()).toBe(source)
})

it('rejects a variable missing from a second locale or changed to a different format', async () => {
  const { send, read, source } = fixture('Page {page} of {total}')
  for (const pl of ['Strona {page, number}', 'Strona {page} z {total}']) {
    await expect(
      send({ page: 'page', total: 'total' }, 'Page {page, number} of {total, number}', {
        values: { en: 'Page {page, number} of {total, number}', pl },
      }),
    ).rejects.toThrow(/arguments for pl/)
  }
  expect(read()).toBe(source)
})
