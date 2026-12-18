import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it, onTestFinished } from 'vitest'
import { withMessage } from './refresh'
import instrument from './loader'

it('fills only the pending leaf without mutating server messages', () => {
  const base = { nav: { jobs: 'Jobs' } }
  expect(withMessage(base, 'nav.home', 'Home')).toEqual({ nav: { jobs: 'Jobs', home: 'Home' } })
  expect(base.nav).toEqual({ jobs: 'Jobs' })
  for (const key of [
    'nav.jobs',
    'nav.jobs.title',
    'constructor.name',
    '__proto__.bad',
    'nav..home',
  ])
    expect(withMessage(base, key, 'Home')).toBe(base)
})

it('only wraps the generated preview provider in the development loader', () => {
  const layout =
    "const inspection = null;const Inspection = (await import('../shared/i18n/StudioPreview')).Inspection; return <NextIntlClientProvider>{children}</NextIntlClientProvider>"
  const root = mkdtempSync(join(tmpdir(), 'studio-refresh-'))
  onTestFinished(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'src/shared/i18n'), { recursive: true })
  writeFileSync(
    join(root, 'src/shared/i18n/StudioPreview.tsx'),
    "'use client'\nimport 'dev-i18n-studio/inspection.css'\nexport { Inspection } from 'dev-i18n-studio/client'",
  )
  const context = {
    resourcePath: join(root, 'src/app/layout.tsx'),
    getOptions: () => ({ root }),
  }
  expect(instrument.call(context, layout)).toContain('<StudioRefresh origin={inspection?.origin}>')
  const custom = layout.replace('StudioPreview', 'Other')
  expect(instrument.call(context, custom)).toBe(custom)
})

it('leaves custom preview modules and missing companion files alone', () => {
  const context = {
    resourcePath: '/shop/src/app/layout.tsx',
    getOptions: () => ({ root: '/shop' }),
  }
  const layout =
    "const inspection = null;const Inspection = (await import('../shared/i18n/StudioPreview')).Inspection; return <NextIntlClientProvider>{children}</NextIntlClientProvider>"
  expect(instrument.call(context, layout)).toBe(layout)
  const custom = "import { Inspection } from 'dev-i18n-studio/client';export default Inspection"
  expect(
    instrument.call(
      { ...context, resourcePath: '/shop/src/shared/i18n/StudioPreview.tsx' },
      custom,
    ),
  ).toBe(custom)
})
