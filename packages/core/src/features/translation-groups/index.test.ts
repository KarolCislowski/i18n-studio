import { expect, it } from 'vitest'
import { resolveGroup } from './index'

const groups = { shared: ['ui.nav', 'ui.common'], content: ['views'] }

it('groups nested keys by any configured namespace', () => {
  expect(resolveGroup('ui.common.save', groups)).toBe('shared')
  expect(resolveGroup('views.checkout.title', groups)).toBe('content')
})
it('requires a complete namespace segment', () => {
  expect(resolveGroup('ui.navigation.save', groups)).toBeUndefined()
})
