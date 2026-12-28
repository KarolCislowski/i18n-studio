import type { AdapterLoaders } from './contracts'

export const loaders: AdapterLoaders = {
  async framework() {
    return (await import('../setup/routes')).nextFramework
  },
  async bundler() {
    return (await import('../../../../packages/cli/src/turbopack')).turbopack
  },
  async runtime() {
    return (await import('../keyUsage/references')).intlRuntime
  },
  async storage() {
    const { jsonCatalogs } = await import('@i18n-studio/adapter-json')
    return {
      open(directory, locales, features) {
        const { list, read } = jsonCatalogs(directory, locales, features)
        return { list, read }
      },
    }
  },
}

export const reactLoaders: AdapterLoaders = {
  ...loaders,
  async framework() {
    return {
      scanRoutes: () => ({
        app: null,
        files: [],
        warnings: ['Use configured views for React applications.'],
      }),
    }
  },
  async bundler() {
    return (await import('../../../../packages/cli/src/instrumentation')).createBundler()
  },
}
