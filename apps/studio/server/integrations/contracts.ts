import type { BundlerAdapter } from '../../../../packages/cli/src/instrumentation'
export type { BundlerAdapter }

export type Evidence = {
  frameworks: readonly string[]
  bundlers: readonly string[]
  runtimes: readonly string[]
  storage: string
  catalog: 'verified-icu' | 'unverified'
}

export type RouteInventory = {
  app: string | null
  files: string[]
  warnings: string[]
  reactPatterns?: string[]
  routingFiles?: string[]
  publicAssets?: string[]
}

export type FrameworkAdapter = {
  scanRoutes(root: string, signal?: AbortSignal): RouteInventory | Promise<RouteInventory>
}

export type UsageLocation = {
  path: string
  component: string | undefined
  line: number
  column: number
}
export type DirectUse = UsageLocation & {
  role: string | undefined
  key: string
  raw: boolean
  call: string
}
export type Reference = DirectUse | (UsageLocation & { prefix: string })

export type RuntimeAdapter = {
  references(path: string, source: string): Reference[]
}

export type StorageAdapter = {
  open(
    directory: string,
    locales: readonly string[],
    features?: Readonly<Record<string, string>>,
  ): {
    list(): { key: string; values: Record<string, string> }[]
    read(locale: string, key: string): { value: string; revision: string }
  }
}

export type AdapterLoaders = {
  framework: () => Promise<FrameworkAdapter>
  bundler: () => Promise<BundlerAdapter>
  runtime: () => Promise<RuntimeAdapter>
  storage: () => Promise<StorageAdapter>
}
