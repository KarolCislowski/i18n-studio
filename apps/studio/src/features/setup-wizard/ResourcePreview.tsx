import { useState } from 'react'
import { localeCode } from '../../shared/localeCode'
import type { discoverResources } from '../../../server/setup/i18nextResources'

export function ResourcePreview({ report }: { report: ReturnType<typeof discoverResources> }) {
  const [choices, setChoices] = useState<Record<string, string>>({})
  const [confirmed, setConfirmed] = useState(false)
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
        Read-only preview. Check the suggested language and namespace for each file before migrating
        any messages.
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
          <p>Selections stay in this preview and reset on the next scan. No files are changed.</p>
          <button type="button" disabled={pending} onClick={() => setConfirmed(!confirmed)}>
            {confirmed ? 'Review files' : 'Confirm preview'}
          </button>
        </>
      ) : (
        <p>No local JSON resources found. Check your imports or public/locales directory.</p>
      )}
    </section>
  )
}
