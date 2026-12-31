export const setupBodyLimit = 16384
type Action =
  | 'react-review'
  | 'agents'
  | 'media'
  | 'workspaces'
  | 'launch'
  | 'check-ports'
  | 'exclude-copy'
  | 'existing'
  | 'resource'
  | 'connect'
  | 'maintenance'
  | 'scan'
  | 'file-review'
  | 'review-copy'
  | 'apply-copy'
export type Session = { token: string; revision: string }
export async function request(session: Session, action: Action, data: object) {
  const response = await fetch('/api/setup/' + action, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Studio-Session': session.token,
      'X-Studio-Revision': session.revision,
    },
    body: JSON.stringify(data),
  })
  if (response.status === 412) throw Error('Setup changed. Reload this page.')
  if (response.status === 413)
    throw Error('Request too large. Select fewer occurrences or shorten the translations.')
  const result = await response.json()
  if (!response.ok && ['existing', 'connect', 'maintenance'].includes(action))
    throw Error(
      'Check the installation again. Review locale codes, edited templates and occupied files.',
    )
  if (!response.ok)
    throw Error(
      result.error ??
        (action === 'scan'
          ? 'Cannot scan this project. Check that TypeScript is installed and catalogs are readable.'
          : 'The change is unavailable. Scan again and review the current files.'),
    )
  return result
}
