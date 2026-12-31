import { useState } from 'react'
import { localeCode } from '../../shared/localeCode'
import type { setupChanges } from '../../../server/setup/changes'
import { request, type Session } from './setupRequest'
import { NativeCatalogEditor, type Resource } from './NativeCatalogEditor'
type Report = NonNullable<ReturnType<ReturnType<typeof setupChanges>['existing']>['i18next']>

export function ResourcePreview({
  report,
  session,
  lock,
}: {
  report: Report
  session: Session
  lock: (locked: boolean) => void
}) {
  const [file, setFile] = useState<Resource>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  async function open(path: string) {
    lock(true)
    setLoading(true)
    setError('')
    try {
      setFile(await request(session, 'resource', { action: 'open', mapping: report.mapping, path }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      lock(false)
      setLoading(false)
    }
  }
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState(false)
  if (file)
    return (
      <NativeCatalogEditor
        initial={file}
        session={session}
        lock={lock}
        close={() => setFile(undefined)}
      />
    )
  const rows = report.files.map((file) => ({
    ...file,
    group: localeCode(file.locale) + ' / ' + file.namespace,
  }))
  const counts = new Map<string, number>()
  for (const { group } of rows) counts.set(group, (counts.get(group) ?? 0) + 1)
  const pending = [...counts].some(([key, size]) => size > 1 && !choices[key])
  const visible = confirmed
    ? rows.filter((row) => !choices[row.group] || choices[row.group] === row.path)
    : rows
  return (
    <section className="resource-preview">
      <h3>i18next resources</h3>
      <p>
        Check the language and namespace for each file.{' '}
        {report.mapping
          ? 'Confirm your choices to edit translations.'
          : 'This setup supports read-only review.'}
      </p>
      {report.warnings.length > 0 && (
        <details open>
          <summary>Needs review ({report.warnings.length})</summary>
          <ul>
            {report.warnings.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </details>
      )}
      {Object.entries(report.options).map(([name, value]) => (
        <p key={name}>
          <strong>{name}</strong> <code>{JSON.stringify(value)}</code>
        </p>
      ))}
      {report.files.length ? (
        <>
          <div tabIndex={0} role="region" aria-label="Resource files">
            <table>
              <thead>
                <tr>
                  <th>Language</th>
                  <th>Namespace</th>
                  <th>File</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ locale, namespace, path, source, group }) => (
                  <tr key={JSON.stringify([locale, namespace, path])}>
                    <td>{locale}</td>
                    <td>{namespace}</td>
                    <td>
                      {!confirmed && counts.get(group)! > 1 ? (
                        <label>
                          <input
                            type="radio"
                            name={group}
                            aria-label={'Use ' + path}
                            checked={choices[group] === path}
                            onChange={() => setChoices({ ...choices, [group]: path })}
                          />
                          <code>{path}</code>
                        </label>
                      ) : (
                        <code>{path}</code>
                      )}
                      <small>{source}</small>
                      {confirmed && report.mapping && (
                        <button
                          type="button"
                          aria-label={'Edit ' + path}
                          disabled={loading}
                          onClick={() => open(path)}
                        >
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p role="status">
            {confirmed
              ? 'Preview confirmed for ' +
                visible.length +
                (visible.length === 1 ? ' file.' : ' files.')
              : pending
                ? 'Choose one file for each conflicting language and namespace.'
                : 'Confirm the suggested files for this preview.'}
          </p>
          <p>Scanning again clears your selection. Only saving translations changes files.</p>
          {error && <p role="alert">{error}</p>}
          <button
            type="button"
            disabled={loading || pending}
            onClick={() => setConfirmed(!confirmed)}
          >
            {confirmed ? 'Review files' : 'Confirm preview'}
          </button>
        </>
      ) : (
        <p>No local JSON resources found. Check your imports or public/locales directory.</p>
      )}
    </section>
  )
}
