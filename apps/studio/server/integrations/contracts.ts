export type Evidence = {
  frameworks: readonly string[]
  bundlers: readonly string[]
  runtimes: readonly string[]
  storage: string
  catalog: 'verified-icu' | 'unverified'
}

export type FrameworkAdapter = {
  scanRoutes(root: string): { files: string[]; warnings: string[] }
}

export type BundlerAdapter = {
  instrument(
    source: string,
    context: {
      root: string
      path: string
      workspaces?: { directory: string; path: string }[]
      watch?: (file: string) => void
    },
  ): string
}

export type RuntimeAdapter = {
  references(
    path: string,
    source: string,
  ): Array<({ key: string } | { prefix: string }) & { path: string; line: number; column: number }>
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
