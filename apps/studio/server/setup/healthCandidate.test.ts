import { it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanWithCatalog } from './scanWithCatalog'
import { prepareSource } from '../source'
it('resolves only the scanned occurrence and rejects a later source edit', async () => {
  const root = mkdtempSync(join(tmpdir(), 'studio-health-'))
  try {
    const source = 'export function Card(){return <button>Send</button>}'
    const path = join(root, 'Card.tsx')
    writeFileSync(path, source)
    const scan = await scanWithCatalog(root, ['en'], null, new Map(), new AbortController().signal)
    const item = scan.report.items[0]!
    const candidate = scan.candidate(item.id)
    expect(candidate).toMatchObject({
      text: 'Send',
      location: { path: 'Card.tsx', occurrence: item.occurrence },
    })
    expect(() => scan.candidate('Card.tsx')).toThrow()
    scan.exclude({ id: item.id, excluded: true })
    expect(() => scan.candidate(item.id)).toThrow()
    const next = await scanWithCatalog(root, ['en'], null, new Map(), new AbortController().signal)
    const id = next.report.items[0]!.id
    next.exclude({ id, excluded: false })
    expect(next.candidate(id)).toEqual(candidate)
    writeFileSync(path, source + ' ')
    expect(() => prepareSource(root, candidate.location, 'cart.send', true)).toThrow(/changed/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

it('offers a verified binding for an app-specific component with a computed count', async () => {
  const root = mkdtempSync(join(tmpdir(), 'studio-bind-scan-'))
  try {
    const source = `import {Promotion} from '@app/ui'
 export function Hero(){const jobsCount=25000;return <Promotion>{jobsCount.toLocaleString()} jobs</Promotion>}`
    writeFileSync(join(root, 'Hero.tsx'), source)
    const scan = await scanWithCatalog(root, ['en'], null, new Map(), new AbortController().signal)
    const item = scan.report.items.find((row) => row.text.includes('jobs'))!
    const { location } = scan.candidate(item.id)
    expect(location.binding).toMatchObject({
      kind: 'plural',
      args: [{ name: 'count', expression: 'jobsCount' }],
    })
    const change = prepareSource(root, location, 'jobs', true, { count: 'jobsCount' })
    expect(change.after).toContain("<Promotion>{t('jobs', { count: jobsCount })}</Promotion>")
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
