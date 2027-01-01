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
  const { declared, installed, files, manual } = checks
  const runtime = checks.runtime
  const packages = runtime === 'react-i18next' ? 'i18next 25 and react-i18next 16' : runtime + ' 4'
  const issues =
    (manual ? Number(!manual.config) + Number(!manual.layout) : 0) +
    Number(!declared) +
    Number(!installed) +
    files.filter((file) => file.status !== 'matched').length
  return (
    <section className="dependency-review integration-checks" aria-labelledby="check-title">
      {manual && (
        <section>
          <h2>Finish the integration</h2>
          {manual.config && manual.layout && <p>Plugin and provider detected.</p>}
          {!manual.config && (
            <>
              <p>
                Wrap your existing Next.js configuration with the plugin. Preserve your current
                export style and other plugins.
              </p>
              <pre>{`import createNextIntlPlugin from 'next-intl/plugin'
const withNextIntl = createNextIntlPlugin('./${manual.request}')
// Wrap the exported settings with withNextIntl(...)`}</pre>
            </>
          )}
          {!manual.layout && (
            <>
              <p>
                In the async root layout, set <code>lang={'{locale}'}</code> on html. Wrap all body
                contents, including providers and parallel slots.
              </p>
              <pre>{`import { NextIntlClientProvider } from 'next-intl'
import { getLocale } from 'next-intl/server'
// Before returning the layout
const locale = await getLocale()
// Inside body
<NextIntlClientProvider>{children}</NextIntlClientProvider>`}</pre>
            </>
          )}
          <p>
            Run checks again to look for these patterns, then test the app. Custom names may require
            manual verification. Undo removes generated files only. Revert your own edits
            separately.
          </p>
        </section>
      )}
      <h2 id="check-title">Integration checks</h2>
      <p aria-live="polite">
        {issues === 0
          ? manual
            ? 'Static checks passed. Verify the app manually.'
            : 'All checks passed.'
          : issues === 1
            ? '1 item needs review.'
            : issues + ' items need review.'}
      </p>
      <ul>
        <li>
          <Result passed={declared} />
          {declared
            ? `${packages} declared in package.json.`
            : `Check ${packages} in package.json dependencies.`}
        </li>
        <li>
          <Result passed={installed} />
          {installed
            ? `${packages} found in local node_modules.`
            : `Could not verify ${packages} in local node_modules.`}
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
        These checks compare files with the preview. They do not run{' '}
        {runtime === 'next-intl' ? 'Next.js' : 'Vite'}. Edited files block undo.
      </p>
      <button type="button" disabled={busy} onClick={onVerify}>
        <RefreshCw />
        Run checks again
      </button>
    </section>
  )
}
