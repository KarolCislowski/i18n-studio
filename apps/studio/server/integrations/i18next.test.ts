import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { reactRequirements } from '../../src/features/setup-wizard/reactRequirements'
import { analyzeProject } from '../setup/analyze'
import { skillContext } from '../skills/context'
import { editRuntime, runtimeReview } from './editRuntime'
import { selectIntegration } from './index'

let root: string
const pair = { i18next: '^25', 'react-i18next': '^15' }

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'studio-i18next-'))
  writeFileSync(join(root, 'vite.config.ts'), 'throw Error("Do not load application code")')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

function project(deps: object, devDependencies = {}) {
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      dependencies: { react: '19', 'react-dom': '19', vite: '8', ...deps },
      devDependencies,
    }),
  )
  return analyzeProject(root)
}

it.each([
  [pair, {}, 'unsupported-runtime', 'Detected react-i18next with i18next'],
  [{ i18next: '25' }, {}, 'incomplete-i18next', 'Missing react-i18next'],
  [{ 'react-i18next': '15' }, {}, 'incomplete-i18next', 'Missing i18next'],
  [{ i18next: '25' }, { 'react-i18next': '15' }, 'development-only-runtime', 'dependencies'],
  [{ ...pair, 'use-intl': '4' }, {}, 'ambiguous-runtime', 'Multiple translation runtimes'],
] as const)('reports %j without enabling ICU edits', (deps, dev, reason, message) => {
  const report = project(deps, dev)
  expect(reactRequirements(report)).toContain(message)
  expect(skillContext(root)).toMatchObject({
    integration: null,
    reason,
    libraries: report.libraries,
  })
  expect(editRuntime(root)).toBeUndefined()
})

it('rejects a paired i18next declaration as incompatible with ICU, not ambiguous', () => {
  const input = {
    frameworks: ['react'],
    bundlers: ['vite'],
    storage: 'json',
    catalog: 'verified-icu',
    runtimes: Object.keys(pair),
  } as const
  expect(selectIntegration(input)).toMatchObject({
    mode: 'blocked',
    reason: 'incompatible-runtime',
  })
  expect(selectIntegration({ ...input, runtimes: [...input.runtimes, 'next-intl'] })).toMatchObject(
    { mode: 'blocked', reason: 'ambiguous-runtime' },
  )
})

it('invalidates an ICU edit when the project adopts i18next', () => {
  project({ 'use-intl': '4' })
  const review = runtimeReview(root)
  expect(review.select()).toBe('use-intl')
  project({ ...pair, 'use-intl': '4' })
  expect(() => review.verify()).toThrow('Translation runtime changed')
})

it('preserves the legacy Next default only without i18next evidence', () => {
  expect(editRuntime(root)).toBe('next-intl')
  for (const name of ['react-i18next', 'i18next', 'next-i18next']) {
    writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { [name]: '1' } }))
    expect(editRuntime(root)).toBeUndefined()
  }
})
