import { expect, it } from 'vitest'
import { replacement, visitLabels } from '../../../packages/cli/src/jsx'
import type { Binding } from '../../../packages/cli/src/location'
import { firstTranslator } from './firstTranslator'
import { candidates } from './setup/candidates'

const source = [
  'import {formatJobCount,getHeroJobCount} from "./stats"',
  'export default async function Home() {',
  '  const jobFilters = await fetchJobFiltersFromBackend()',
  '  const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`',
  '  return <H4>{jobCountLabel}</H4>',
  '}',
].join('\n')
const raw = 'getHeroJobCount(jobFilters)'
const selection = { count: raw, $format: 'keep', $numeric: 'yes', $target: 'definition' }
function detect(text: string) {
  let found: Binding | undefined
  visitLabels(
    text,
    (_, child, checker, binding) => {
      if (child.getText() === '{jobCountLabel}') found = binding
    },
    undefined,
    'instrument',
  )
  return found
}
const change = (text = source, values = selection) =>
  firstTranslator(text, text.indexOf('{jobCountLabel}'), 'hero.jobs', values)
it('traces an async home page label from the heading to its formatter and single evaluation', () => {
  expect(detect(source)).toMatchObject({
    kind: 'plural',
    origin: {
      name: 'jobCountLabel',
      line: 4,
      uses: 1,
      formatter: 'formatJobCount',
      unverified: true,
    },
    args: [{ name: 'count', expression: raw }],
  })
  expect(candidates('app/page.tsx', source)).toContainEqual(
    expect.objectContaining({ kind: 'Plural', text: '{…} jobs', canIntroduce: true }),
  )
  const result = change()!
  expect(result.updated).toContain('const t = await getTranslations()')
  expect(result.updated).toContain('const jobCount = getHeroJobCount(jobFilters)')
  expect(result.updated).toContain(
    'const jobCountLabel = t("hero.jobs", { count: jobCount, formattedCount: formatJobCount(jobCount) })',
  )
  expect(result.updated).toContain('<H4>{jobCountLabel}</H4>')
  expect(result.updated.split(raw)).toHaveLength(2)
  expect(result.after).toContain('formatJobCount(jobCount)')
})
it('can switch to locale formatting only after confirming the raw number', () => {
  expect(change(source, { ...selection, $numeric: 'no' })).toBeUndefined()
  expect(change(source, { ...selection, count: 'other()' })).toBeUndefined()
  const update = change(source, { ...selection, $format: 'locale' })!.updated
  expect(update).toContain('t("hero.jobs", { count: jobCount })')
  expect(update).not.toContain('formatJobCount(')
})
it('can translate one use without changing a sibling or calling either helper twice', () => {
  const text = source.replace(
    '<H4>{jobCountLabel}</H4>',
    '<><H4>{jobCountLabel}</H4><p>{jobCountLabel}</p></>',
  )
  expect(detect(text)?.origin?.uses).toBe(2)
  const next = change(text, { ...selection, $target: 'usage' })!.updated
  expect(next).toContain('<p>{jobCountLabel}</p>')
  expect(next).toContain('<H4>{t("hero.jobs",')
  expect(next.split(raw)).toHaveLength(2)
  expect(next.split('formatJobCount(')).toHaveLength(2)
  expect(next).toContain(' jobs`')
})
it.each([
  ['"Home"', {}, 't("hero.jobs")'],
  ['`Hello ${name}`', { name: 'name' }, 't("hero.jobs", { name: name })'],
  ['"Hello " + name', { name: 'name' }, 't("hero.jobs", { name: name })'],
  ['`${total} jobs`', { count: 'total' }, 't("hero.jobs", { count: total })'],
] as const)('handles a local label defined by %s', (init, args, expected) => {
  const text =
    'import {useTranslations} from "next-intl"\nexport function Card(){const t=useTranslations();const name="Alex";const total=3;const jobCountLabel=' +
    init +
    ';return <p>{jobCountLabel}</p>}'
  expect(
    replacement(text, text.indexOf('{jobCountLabel}'), 'hero.jobs', {
      ...args,
      $target: 'definition',
    })?.updated,
  ).toContain('const jobCountLabel=' + expected)
})
it('rejects mutable labels, known non-numeric inputs and arbitrary nested calls', () => {
  for (const text of [
    source.replace('const jobCountLabel', 'let jobCountLabel'),
    source.replace(raw, '"a"'),
    source.replace('formatJobCount(', 'sendEvent('),
    source.replace(raw, 'getHeroJobCount(next())'),
  ])
    expect(detect(text)).toBeUndefined()
})

it('rejects a catalog that would lose a custom formatter and saves the reviewed expression', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } = await import('node:fs')
  const { join } = await import('node:path')
  const { tmpdir } = await import('node:os')
  const { createHash } = await import('node:crypto')
  const { createTranslations } = await import('./creation')
  const { jsonCatalogs } = await import('@i18n-studio/adapter-json')
  const root = mkdtempSync(join(tmpdir(), 'studio-count-'))
  try {
    const dir = join(root, 'messages')
    mkdirSync(dir)
    writeFileSync(join(dir, 'en.json'), '{}')
    writeFileSync(join(root, 'Home.tsx'), source)
    const location = {
      path: 'Home.tsx',
      line: 5,
      offset: source.indexOf('{jobCountLabel}'),
      revision: createHash('sha256').update(source).digest('hex'),
    }
    const storage = jsonCatalogs(dir, ['en'])
    const send = (en: string, extra = {}) =>
      createTranslations(storage, root, Buffer.from('test'), {
        operation: 'extract',
        key: 'hero.jobs',
        bindings: selection,
        values: { en },
        existing: {},
        location,
        ...extra,
      })
    await expect(send('{count, plural, other {# jobs}}')).rejects.toThrow(/arguments/)
    const message = '{count, plural, other {{formattedCount} jobs}}'
    await expect(
      send(message, {
        values: {
          en: message,
          pl: '{count, plural, other {prac}}',
          sv: '{count, plural, other {jobb}}',
        },
      }),
    ).rejects.toThrow(/Insert number.*pl, sv/)
    await expect(send("{count, plural, other {'#' jobs}}")).rejects.toThrow(/Insert number.*en/)
    const preview = await send(message)
    expect(readFileSync(join(root, 'Home.tsx'), 'utf8')).toBe(source)
    await send(message, preview.data)
    expect(readFileSync(join(root, 'Home.tsx'), 'utf8')).toContain(
      'formattedCount: formatJobCount(jobCount)',
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('derives a fresh count name and resolves a locally typed count without a prompt', () => {
  const text = source
    .replaceAll('jobCountLabel', 'orderCountLabel')
    .replace(
      'const jobFilters = await fetchJobFiltersFromBackend()',
      'const orderCount = 1; const total = 2',
    )
    .replace('formatJobCount(getHeroJobCount(jobFilters))', 'formatJobCount(total)')
  const result = firstTranslator(text, text.indexOf('{orderCountLabel}'), 'orders.total', {
    count: 'total',
    $format: 'keep',
    $target: 'definition',
  })
  expect(result?.updated).toContain('const orderCount2 = total')
  expect(result?.binding?.origin?.unverified).toBe(false)
})

it.each([
  "Don't be just an applicant.",
  'Don’t be just an applicant.',
  'Use t for time',
  'How to use next-intl',
  'getTranslations examples',
])('ignores visible copy when checking translator collisions: %s', (copy) => {
  const page = source.replace(
    '<H4>{jobCountLabel}</H4>',
    '<><p>' + copy + '</p><H4>{jobCountLabel}</H4></>',
  )
  const plan = change(page)
  expect(plan?.updated).toContain('const t = await getTranslations()')
  expect(plan?.updated).toContain('<p>' + copy + '</p>')
  expect(plan?.updated).toContain('const jobCountLabel = t("hero.jobs"')
  expect(
    candidates('app/page.tsx', page).find((item) => item.kind === 'Plural')?.canIntroduce,
  ).toBe(true)
})
it('ignores translator names in comments and Unicode escapes in strings but protects real identifiers', () => {
  const page = source.replace(
    '  const jobFilters',
    '  const example = describe("next-intl")\n  // t, next-intl, getTranslations\n  const space = "\\u00a0"\n  const jobFilters',
  )
  expect(change(page)?.updated).toContain('const t = await getTranslations()')
  for (const code of [
    'const \\u0074 = 1',
    'const getTranslations = 1',
    'const value = t()',
    'const { t } = props',
  ]) {
    expect(
      change(source.replace('  const jobFilters', code + '\n  const jobFilters')),
    ).toBeUndefined()
  }
})
