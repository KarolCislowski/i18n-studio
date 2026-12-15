import { Box, Code2, FolderTree, Languages, Package, Route, TriangleAlert } from 'lucide-react'
import type { ProjectReport } from '../../../server/setup/analyze'

export default function ProjectSummary({
  report,
  configured,
}: {
  report: ProjectReport
  configured: boolean
}) {
  const warnings = [
    !report.next &&
      'No Next.js dependency found. Check that you started Studio from the app directory.',
    report.router !== 'App Router' &&
      'The first setup target is Next.js 16 with the App Router. Review the routing structure before integrating.',
    report.studio &&
      'An existing Studio configuration was found. Keep it when connecting translations.',
    !configured &&
      report.libraries.length > 0 &&
      'Review the existing translation setup before adding another provider.',
    report.pnp && 'Yarn Plug’n’Play detected. Check Turbopack compatibility before installation.',
    (report.conflictingManagers || report.lockfiles.length > 1) &&
      'Conflicting package manager information found. Confirm the package manager before installation.',
  ]
  const details = [
    { label: 'Next.js', value: report.next, icon: Box },
    { label: 'React', value: report.react, icon: Code2 },
    { label: 'Routing', value: report.router, icon: Route },
    { label: 'Source folder', value: report.directories.join(', '), icon: FolderTree },
    { label: 'Package manager', value: report.manager, icon: Package },
    {
      label: 'Translation libraries',
      value: report.libraries.join(', ') || 'None detected',
      icon: Languages,
    },
  ]
  return (
    <>
      <p>
        {configured
          ? 'Your generated catalogs are available. Continue to review setup options.'
          : 'We checked your project files and declared dependencies. Review the results before choosing your languages.'}
      </p>
      <dl className="facts">
        {details.map(({ label, value, icon: Icon }) => (
          <div key={label}>
            <dt>
              <Icon />
              {label}
            </dt>
            <dd>{value || 'Not detected'}</dd>
          </div>
        ))}
      </dl>
      <div className="tags">
        <span>{report.typescript ? 'TypeScript detected' : 'No TypeScript detected'}</span>
        <span>{report.studio ? 'Studio config found' : 'No Studio config'}</span>
        {report.routingFiles.map((file) => (
          <span key={file}>{file}</span>
        ))}
      </div>
      {warnings.map(
        (text) =>
          text && (
            <p key={text} className="warning">
              <TriangleAlert />
              {text}
            </p>
          ),
      )}
    </>
  )
}
