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
