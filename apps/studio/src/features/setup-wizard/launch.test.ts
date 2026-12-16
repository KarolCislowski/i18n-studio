import { expect, it } from 'vitest'
import { launchCommand } from './launch'

it.each([
  ['npm', 'npm run dev:i18n'],
  ['Yarn', 'yarn dev:i18n'],
  ['pnpm', 'pnpm dev:i18n'],
  ['Bun', 'bun run dev:i18n'],
])('uses the %s script runner only for the generated script', (manager, expected) => {
  const ports = { appPort: 3100, studioPort: 4600 }
  expect(launchCommand(manager, { ...ports, script: true })).toBe(expected)
  expect(launchCommand(manager, ports)).toContain(
    'dev-i18n-studio dev -- next dev --hostname localhost --port 3100',
  )
})
