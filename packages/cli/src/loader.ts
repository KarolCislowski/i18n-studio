import { turbopack } from './turbopack.js'

type LoaderContext = {
  resourcePath: string
  addDependency?: (file: string) => void
  getOptions: () => { root: string; workspaces?: { directory: string; path: string }[] }
}

export default function instrument(this: LoaderContext | void, source: string) {
  if (!this?.resourcePath) return turbopack.instrument(source, { root: '', path: '' })
  const { root, workspaces } = this.getOptions()
  return turbopack.instrument(source, {
    root,
    path: this.resourcePath,
    ...(workspaces && { workspaces }),
    ...(this.addDependency && { watch: this.addDependency.bind(this) }),
  })
}
