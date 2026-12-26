import type { AdapterLoaders } from './contracts'

export const loaders: AdapterLoaders = {
  async framework() {
    const { scanRoutes } = await import('../setup/routes')
    return { scanRoutes }
  },
  async bundler() {
    const { default: instrument } = await import('../../../../packages/cli/src/loader')
    return {
      instrument(source, { root, path, workspaces, watch }) {
        return instrument.call(
          {
            resourcePath: path,
            getOptions: () => ({ root, ...(workspaces && { workspaces }) }),
            ...(watch && { addDependency: watch }),
          },
          source,
        )
      },
    }
  },
  async runtime() {
    const { references } = await import('../keyUsage/references')
    return { references }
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
