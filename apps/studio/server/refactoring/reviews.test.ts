import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, afterEach } from 'vitest'
import { fileReviews } from './reviews'

const root = mkdtempSync(join(tmpdir(), 'studio-files-'))
afterEach(() => rmSync(root, { recursive: true, force: true }))
it('checks proposed bytes without writing, rejects stale inputs and isolates recorded files', async () => {
  const reviews = fileReviews(root, join(root, 'state'))
  const file = { path: 'a.ts', from: 'const a:number=1', to: 'const a:number="bad"' }
  writeFileSync(join(root, file.path), file.from)
  writeFileSync(
    join(root, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { types: [], skipLibCheck: true }, include: ['a.ts'] }),
  )
  const batch = reviews.stage('preview', 'Test', [file])
  expect(await reviews.query({ action: 'history' })).toEqual([])
  await expect(reviews.query({ token: 'preview', index: '../a.ts' })).rejects.toThrow()
  expect(await reviews.query({ token: 'preview', action: 'check' })).toMatchObject({
    issues: [expect.stringContaining('TS2322')],
  })
  expect(readFileSync(join(root, file.path), 'utf8')).toBe(file.from)
  writeFileSync(join(root, file.path), file.to)
  await expect(reviews.query({ token: 'preview', action: 'check' })).rejects.toThrow(/changed/)
  writeFileSync(join(root, file.path), file.from)
  batch.apply(() => writeFileSync(join(root, file.path), file.to))
  const history = (await reviews.query({ action: 'history' })) as { token: string }[]
  expect(history).toHaveLength(1)
  expect(history[0]!.token).not.toBe('preview')
  expect(await reviews.query({ token: history[0]!.token, index: 0 })).toEqual(file)
  await expect(reviews.query({ token: 'preview', index: 0 })).rejects.toThrow()
})

it('retains the latest twenty applied changes and keeps checks out of history', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-stack-'))
  const reviews = fileReviews(dir, join(dir, 'state'))
  for (let i = 0; i < 21; i++) {
    const label = String(i)
    writeFileSync(join(dir, 'a.ts'), '')
    reviews
      .stage(label, label, [{ path: 'a.ts', from: '', to: label }])
      .apply(() => writeFileSync(join(dir, 'a.ts'), label))
  }
  const history = (await reviews.query({ action: 'history' })) as { label: string; token: string }[]
  expect(history.map((item) => item.label)).toEqual(
    Array.from({ length: 20 }, (_, i) => String(20 - i)),
  )
  await expect(reviews.query({ token: history[0]!.token, action: 'check' })).rejects.toThrow()
  rmSync(dir, { recursive: true, force: true })
})
