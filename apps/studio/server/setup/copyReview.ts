import type { SourceIndex } from './scan'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { scanWithCatalog } from './scanWithCatalog'
import { catalogPaths, type configuredCatalogs } from './configuredCatalogs'
type Project = ReturnType<typeof configuredCatalogs>
export function scanCopy(root: string, project: Project, index: SourceIndex) {
  const paths = project && catalogPaths(root, project)
  const locales = project?.locales ?? []
  const storage = paths && jsonCatalogs(paths.shared, locales, paths.features)
  return { project, ...scanWithCatalog(root, locales, storage, index) }
}

export type CopyReport = ReturnType<typeof scanCopy>['report']
export type CopyPreview = ReturnType<ReturnType<typeof scanCopy>['review']>
