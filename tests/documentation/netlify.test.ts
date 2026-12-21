import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { expect, it } from 'vitest'

it('skips Git builds only when the handbook and its hosting configuration are unchanged', () => {
  const config = readFileSync('netlify.toml', 'utf8')
  const command = config.match(/^\s*ignore\s*=\s*'(.+)'$/m)?.[1]
  expect(command, 'Missing Netlify ignore rule').toBeDefined()
  const cwd = mkdtempSync(join(tmpdir(), 'netlify-docs-'))
  try {
    const git = (...args: string[]) =>
      execFileSync('git', args, { cwd, encoding: 'utf8', env: { PATH: process.env.PATH } }).trim()
    git('init', '--quiet')
    const tree = (...files: string[]) => {
      git('read-tree', '--empty')
      for (const file of files) {
        mkdirSync(dirname(join(cwd, file)), { recursive: true })
        writeFileSync(join(cwd, file), 'example')
        git('add', '--', file)
      }
      return git('write-tree')
    }
    const result = (before: string, after: string) =>
      spawnSync('bash', ['-c', command!], {
        cwd,
        env: { PATH: process.env.PATH, CACHED_COMMIT_REF: before, COMMIT_REF: after },
      }).status
    const empty = tree()
    const app = tree(
      'apps/studio/src/app/main.tsx',
      'packages/cli/package.json',
      'pnpm-lock.yaml',
      'README.md',
      'docs/roadmap.md',
    )
    const docs = tree('apps/docs/src/app/page.tsx')
    expect(result(empty, app)).toBe(0)
    expect(result(docs, docs)).toBe(0)
    expect(result(empty, docs)).toBe(1)
    expect(result(docs, empty)).toBe(1)
    expect(
      result(empty, tree('apps/docs/public/lessons/cart.webm', 'packages/cli/package.json')),
    ).toBe(1)
    expect(result(empty, tree('netlify.toml'))).toBe(1)
    expect(result('', app)).toBe(1)
    expect(result(app, '')).toBe(1)
    expect(result('unavailable', app)).toBe(1)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
