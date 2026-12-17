import type { CopyReport } from '../../../server/setup/copyReview'

export function ScanSummary({ report }: { report: CopyReport }) {
  const { reused, ignoredDirectories } = report
  if (!reused && !ignoredDirectories) return null
  return (
    <p>
      {reused > 0 && (
        <>
          Reused analysis for {reused} {reused === 1 ? 'file' : 'files'}.{' '}
        </>
      )}
      {ignoredDirectories > 0 && (
        <>
          Ignored directories: {ignoredDirectories} (from <code>.i18n-studioignore</code>).
        </>
      )}
    </p>
  )
}
