import { expect, it } from 'vitest'
import { auditOptions, auditResult } from './audit'
import { capture } from './baseline'
import type { Report } from './report'

const issue = { code: 'missing', key: 'cart.pay', locale: 'pl' } as const
const report: Report = {
  version: 1,
  complete: true,
  scanned: 1,
  ignoredDirectories: 0,
  skippedText: 0,
  skippedUsage: 0,
  excluded: 0,
  repeated: [],
  dynamicReferences: 0,
  unused: [],
  languages: [],
  issues: [issue, { ...issue }],
}

it('consumes only one accepted occurrence and keeps the original report unchanged', () => {
  const result = auditResult(report, capture([issue]))
  expect(result.exitCode).toBe(1)
  expect(result.output.issues.map((i) => i.status)).toEqual(['known', 'new'])
  expect(issue).not.toHaveProperty('status')
})
it('never certifies a partial scan against a baseline', () => {
  const result = auditResult(
    { ...report, skippedUsage: 1, complete: false },
    capture(report.issues),
  )
  expect(result.exitCode).toBe(2)
  expect(result.output.issues.every((i) => i.status === 'unclassified')).toBe(true)
})
it('rejects write options, implicit trust and trailing arguments', () => {
  for (const args of [
    ['--baseline', 'known.json'],
    ['--trusted-config', '--write-baseline', 'new.json'],
    ['--trusted-config', '--baseline', 'a', 'b'],
  ]) {
    expect(() => auditOptions('.', args)).toThrow(/Usage/)
  }
})
