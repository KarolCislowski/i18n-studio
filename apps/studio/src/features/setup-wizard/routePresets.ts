import type { RouteRule } from './routeRules'

export const presets = ['Website', 'Store', 'Business app', 'SaaS'] as const
type Preset = (typeof presets)[number]
export function starterRules(name: Preset, rules: readonly RouteRule[]) {
  const login: RouteRule = { path: '/login', scope: 'exact', strategy: 'browser' }
  const templates: Record<Preset, RouteRule[]> = {
    Website: [
      { path: '/', scope: 'exact', strategy: 'browser' },
      { path: '/blog', scope: 'section', strategy: 'url' },
    ],
    Store: [
      { path: '/products', scope: 'section', strategy: 'url' },
      { path: '/checkout', scope: 'section', strategy: 'profile' },
      { path: '/account', scope: 'section', strategy: 'profile' },
    ],
    'Business app': [
      login,
      { path: '/dashboard', scope: 'section', strategy: 'profile' },
      { path: '/admin', scope: 'section', strategy: 'profile' },
    ],
    SaaS: [
      login,
      {
        path: '/app',
        scope: 'section',
        strategy: 'priority',
        sources: ['tenant', 'profile', 'cookie', 'browser'],
      },
    ],
  }
  return templates[name].filter((item) => !rules.some((rule) => rule.path === item.path))
}
