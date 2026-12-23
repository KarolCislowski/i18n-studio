import DependencyReview, { RefreshDependencies } from './DependencyReview'
import FileDiff from '../../shared/FileDiff'
import { canApply, canCreateOnly } from './integrationPlan'
import type { ProjectReport } from '../../../server/setup/analyze'
import type { SetupPolicy } from './integrationPlan'
import { integrationPlan } from './integrationPlan'
import { downloadJson } from '../../shared/downloadJson'
import { FileDown } from 'lucide-react'

export default function FilePreview({
  report,
  policy,
  busy,
  onRefresh,
  onInstall,
}: {
  report: ProjectReport
  policy: SetupPolicy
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
      {preview.files.length === 0 && policy.strategy !== 'url' && (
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
          ) : canCreateOnly(report, preview.files) ? (
            <section>
              <h3>Manual integration needed</h3>
              <p>
                Studio cannot safely merge every file. Create new files only writes entries marked
                Create. Existing files, including Update entries, stay unchanged.
              </p>
              <ul>
                {preview.files
                  .filter((file) => file.action !== 'Create')
                  .map((file) => (
                    <li key={file.path}>
                      <code>{file.path}</code>{' '}
                      {file.action === 'Update'
                        ? 'Apply the proposed update manually.'
                        : file.path.startsWith('next.config.')
                          ? 'Review the configuration export and plugins. Wrap the final settings once with withNextIntl.'
                          : 'Check the server layout, its slots and HTML structure. Wrap the body contents with NextIntlClientProvider.'}
                    </li>
                  ))}
              </ul>
              <p>
                Download the file preview for merge instructions. After creating the files, finish
                the integration and run checks again.
              </p>
            </section>
          ) : (
            <p>
              Declare next-intl 4 in dependencies and click Check dependencies again to continue.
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
