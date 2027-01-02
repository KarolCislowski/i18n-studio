import type { Reviews } from '../refactoring/reviews'
import type { ScanProgress } from './scanSession'
import type { SourceIndex } from './scan'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { scanWithCatalog } from './scanWithCatalog'
import { catalogPaths, type configuredCatalogs } from './configuredCatalogs'
type Project = ReturnType<typeof configuredCatalogs>
export async function scanCopy(
  root: string,
  project: Project,
  index: SourceIndex,
  signal: AbortSignal,
  progress?: (value: ScanProgress) => void,
  reviews?: Reviews,
) {
  const paths = project && catalogPaths(root, project)
  const locales = project?.locales ?? []
  const storage = paths && jsonCatalogs(paths.shared, locales, paths.features)
  return {
    project,
    ...(await scanWithCatalog(
      root,
      locales,
      storage,
      index,
      signal,
      progress,
      reviews,
      paths?.features,
    )),
  }
}

export type CopyReport = Awaited<ReturnType<typeof scanCopy>>['report']
export type CopyPreview = ReturnType<Awaited<ReturnType<typeof scanCopy>>['review']>
