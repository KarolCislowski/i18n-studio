import DependencyReview, { RefreshDependencies } from './DependencyReview'
import FileDiff from './FileDiff'
import { canApply } from './integrationPlan'
import type { ProjectReport } from '../../../server/setup/analyze'
import type { LanguagePolicy } from './resolveLanguage'
import { integrationPlan } from './integrationPlan'
import { downloadJson } from './downloadJson'
import { FileDown } from 'lucide-react'

export default function FilePreview({
  report,
  policy,
  busy,
  onRefresh,
  onInstall,
}: {
  report: ProjectReport
  policy: LanguagePolicy
  busy: boolean
  onInstall: () => void
  onRefresh: () => void
}) {
  const preview = integrationPlan(report, policy)
  return (
    <section className="file-preview">
      <h2>Integration preview</h2>
      {preview.notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      {preview.files.length === 0 && policy.strategy === 'browser' && (
        <RefreshDependencies busy={busy} onRefresh={onRefresh} />
      )}
      {preview.files.length > 0 && (
        <>
          {preview.dependency && (
            <DependencyReview
              onInstall={onInstall}
              dependency={preview.dependency}
              command={preview.command}
              busy={busy}
              onRefresh={onRefresh}
            />
          )}
          <p>
            Expand a file to see its contents. Review entries are merge instructions. Catalogs start
            empty and existing URLs stay unchanged.
          </p>
          {canApply(report, preview.files) ? (
            <p>
              Apply changes will write these files only. Dependencies and lockfiles stay unchanged.
            </p>
          ) : (
            <p>
              Preview only. Applying changes requires next-intl 4 in dependencies, a simple
              TypeScript layout and no manual merge steps.
            </p>
          )}
          {preview.files.map((file) => (
            <details key={file.path}>
              <summary>
                <span>{file.action}</span>
                <code>{file.path}</code>
              </summary>
              <FileDiff file={file} />
            </details>
          ))}
          <button
            type="button"
            onClick={() => downloadJson('i18n-preview.json', { version: 1, ...preview })}
          >
            <FileDown />
            Download file preview
          </button>
        </>
      )}
    </section>
  )
}
