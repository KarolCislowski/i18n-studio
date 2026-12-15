import { CircleCheck, CircleAlert, RefreshCw } from 'lucide-react'
import type { Verification } from '../../../server/setup/verification'

const labels = {
  matched: 'Matches preview',
  writerMissing: 'Check save function',
  lookupMissing: 'Check session function',
  unconfigured: 'Connect your session',
  changed: 'Review changes',
  edited: 'Edited JSON object',
  missing: 'Missing file',
  invalid: 'Expected a JSON object',
  unverified: 'Could not check file',
}

function Result({ passed }: { passed: boolean }) {
  return passed ? (
    <CircleCheck aria-hidden="true" />
  ) : (
    <CircleAlert className="check-warning" aria-hidden="true" />
  )
}

export default function IntegrationChecks({
  checks,
  busy,
  onVerify,
}: {
  checks: Verification
  busy: boolean
  onVerify: () => void
}) {
  const { declared, installed, files } = checks
  const issues =
    Number(!declared) +
    Number(!installed) +
    files.filter((file) => file.status !== 'matched').length
  return (
    <section className="dependency-review integration-checks" aria-labelledby="check-title">
      <h2 id="check-title">Integration checks</h2>
      <p aria-live="polite">
        {issues === 0
          ? 'All checks passed.'
          : issues === 1
            ? '1 item needs review.'
            : issues + ' items need review.'}
      </p>
      <ul>
        <li>
          <Result passed={declared} />
          {declared
            ? 'next-intl 4 declared in package.json.'
            : 'Check next-intl 4 in package.json dependencies.'}
        </li>
        <li>
          <Result passed={installed} />
          {installed
            ? 'next-intl 4 found in local node_modules.'
            : 'Could not verify next-intl 4 in local node_modules.'}
        </li>
        {[...files].reverse().map(({ path, status }) => (
          <li key={path}>
            <Result passed={status === 'matched'} />
            <code>{path}</code>
            <small>{labels[status]}</small>
          </li>
        ))}
      </ul>
      {files.some((file) => file.status === 'writerMissing') && (
        <p>
          Check the import in saveProfileLocale.ts. The selected server function must take one
          language code and return a Promise of a boolean.
        </p>
      )}
      {files.some((file) => file.status === 'lookupMissing') && (
        <p>
          Studio could not find the selected function with its original signature. Check the import
          in getProfileLocale.ts and the exported function.
        </p>
      )}
      {files.some((file) => file.status === 'unconfigured') && (
        <p>
          In <code>getProfileLocale.ts</code>, return the signed-in user’s saved language from your
          server session. Return <code>null</code> for guests or missing preferences. Until
          connected, the app uses the remembered language, browser preferences or the default.
        </p>
      )}
      {!installed && (
        <p>
          Check your package manager and install dependencies if needed. Hoisted packages and
          Plug’n’Play may require manual verification.
        </p>
      )}
      <p>
        These checks compare files with the preview. They do not run Next.js. Edited files block
        undo.
      </p>
      <button type="button" disabled={busy} onClick={onVerify}>
        <RefreshCw />
        Run checks again
      </button>
    </section>
  )
}
