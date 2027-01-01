import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts
it('keeps the original launcher as an alias for the Next.js playground', () => {
  expect(scripts['dev:i18n']).toBe('pnpm dev:i18n:next')
  expect(scripts['dev:i18n:next']).toBe(
    'pnpm build:studio && pnpm --filter @i18n-studio/playground-next dev:i18n',
  )
})
it('builds Studio before starting its independent React playground', () => {
  expect(scripts['dev:i18n:react']).toBe(
    'pnpm build:studio && pnpm --filter @i18n-studio/playground-react dev:i18n',
  )
  const manifest = JSON.parse(readFileSync('apps/playground-react/package.json', 'utf8'))
  expect(manifest.scripts['dev:i18n']).toMatch(/^dev-i18n-studio dev -- vite .*--strictPort/)
  expect({ ...manifest.dependencies, ...manifest.devDependencies }).not.toHaveProperty('next')
})

it('runs the React browser checks against both dev and production builds', () => {
  expect(scripts['test:react']).toContain('pnpm --filter @i18n-studio/playground-react build')
  expect(scripts['test:react']).toContain(
    'playwright test --config tests/playground/playwright.config.ts',
  )
})

it('starts a standalone native i18next playground and tests production isolation', () => {
  expect(scripts['dev:i18n:i18next']).toBe(
    'pnpm build:studio && pnpm --filter @i18n-studio/playground-i18next dev:i18n',
  )
  expect(scripts['test:i18next']).toContain(
    'playwright test --config tests/playground/i18next.config.ts',
  )
})
