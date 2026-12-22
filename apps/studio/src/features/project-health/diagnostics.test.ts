import { expect, it } from 'vitest'
import { diagnosticReport } from './diagnostics'
import type { Snapshot } from './useHealth'

const secret = '/home/me/private.tsx?token=SECRET'
const env = { studio: '1.2.0', node: '24.4.0', catalogOnly: false, token: secret }
const data = {
  rows: [{ key: secret, values: { en: 'Private translation' } }],
  copy: {
    scanned: 12,
    skipped: 0,
    items: [{ path: secret, text: '<div>Private source</div>' }],
    ignoredDirectories: 2,
  },
  usage: { scanned: 12, skipped: 0, dynamic: [secret], keys: { [secret]: [] } },
} as unknown as Snapshot

it('serializes only versions, mode, scan state and aggregate counters', () => {
  expect(JSON.parse(diagnosticReport(env, data))).toEqual({
    studio: '1.2.0',
    node: '24.4.0',
    mode: 'live',
    status: 'complete',
    catalogKeys: 1,
    textFiles: 12,
    usageFiles: 12,
    textEntries: 1,
    dynamicReferences: 1,
    ignoredDirectories: 2,
    skippedText: 0,
    skippedUsage: 0,
  })
})
it('flags inconsistent, skipped and limited scans and rejects malformed fields', () => {
  for (const change of [
    { scanned: 13 },
    { skipped: 1 },
    { limited: true },
    { scanned: secret, skipped: -1 },
  ]) {
    const snapshot = { ...data, copy: { ...data.copy, ...change } } as Snapshot
    const text = diagnosticReport({ ...env, studio: secret, node: '24.4.0-' + secret }, snapshot)
    expect(text).not.toContain(secret)
    expect(text).not.toContain('-1')
    expect(JSON.parse(text)).toMatchObject({
      status: 'partial',
      node: 'unknown',
      studio: 'unknown',
    })
  }
})
it('omits source counters in catalog mode and all counts on scan failure', () => {
  expect(JSON.parse(diagnosticReport({ ...env, catalogOnly: true }, data))).toEqual({
    studio: env.studio,
    node: env.node,
    mode: 'catalog',
    status: 'not run',
    catalogKeys: 1,
  })
  expect(JSON.parse(diagnosticReport(env, undefined))).toEqual({
    studio: env.studio,
    node: env.node,
    mode: 'live',
    status: 'failed',
  })
})
