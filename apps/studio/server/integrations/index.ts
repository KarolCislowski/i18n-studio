import type { AdapterLoaders, Evidence } from './contracts'
import { loaders, reactLoaders } from './loaders'

export type {
  AdapterLoaders,
  Evidence,
  FrameworkAdapter,
  BundlerAdapter,
  RuntimeAdapter,
  StorageAdapter,
} from './contracts'

type Blocker =
  | 'missing-framework'
  | 'ambiguous-framework'
  | 'ambiguous-bundler'
  | 'ambiguous-runtime'
  | 'unsupported-storage'
  | 'unverified-catalog'

function blocked(reason: Blocker) {
  return { mode: 'blocked', reason, capabilities: [], adapters: {} } as const
}

export function selectIntegration(input: Evidence, adapters?: AdapterLoaders) {
  const frameworks = new Set(input.frameworks)
  const bundlers = new Set(input.bundlers)
  const runtimes = new Set(input.runtimes)
  if (!frameworks.size) return blocked('missing-framework')
  if (frameworks.size > 1) return blocked('ambiguous-framework')
  if (bundlers.size > 1) return blocked('ambiguous-bundler')
  if (runtimes.size > 1) return blocked('ambiguous-runtime')
  if (input.storage !== 'json') return blocked('unsupported-storage')
  if (input.catalog !== 'verified-icu') return blocked('unverified-catalog')

  const react = frameworks.has('react') && bundlers.has('vite') && runtimes.has('use-intl')
  const next = frameworks.has('next-app') && bundlers.has('turbopack') && runtimes.has('next-intl')
  if (react || next) {
    return {
      mode: 'live',
      capabilities: ['catalog', 'views', 'inspection', 'references'],
      adapters: adapters ?? (react ? reactLoaders : loaders),
    } as const
  }
  return {
    mode: 'catalog',
    reason: !bundlers.size
      ? 'missing-bundler'
      : !runtimes.size
        ? 'missing-runtime'
        : 'unsupported-combination',
    capabilities: ['catalog'],
    adapters: { storage: (adapters ?? loaders).storage },
  } as const
}
